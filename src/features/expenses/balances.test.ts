import { describe, expect, it } from 'vitest'
import { calculateBalances, effectOn, peopleInExpenses, settle, splitAgain, splitByTimes, totalsFor } from './balances'
import type { Expense } from './types'

/** Instead of chance: the first people get the leftover cents. */
const inOrder = () => 0

function once(personIds: string[]) {
  return personIds.map((personId) => ({ personId, times: 1 }))
}

function expense(payerId: string, cents: number, sharedBy: string[]): Expense {
  return {
    id: 'x',
    tripId: 't',
    payerId,
    enteredById: payerId,
    inPercent: false,
    version: 1,
    editorId: null,
    cents,
    description: '',
    date: '2026-01-01',
    shares: splitByTimes(cents, once(sharedBy), inOrder),
  }
}

describe('splitByTimes', () => {
  it('splits equally and hands out leftover cents', () => {
    const shares = splitByTimes(10000, once(['a', 'b', 'c']), inOrder)
    expect(shares.map((share) => share.cents)).toEqual([3334, 3333, 3333])
  })

  it('charges someone who counts three times three times as much', () => {
    const shares = splitByTimes(2000, [
      { personId: 'a', times: 1 },
      { personId: 'b', times: 3 },
    ])
    expect(shares).toEqual([
      { personId: 'a', times: 1, cents: 500 },
      { personId: 'b', times: 3, cents: 1500 },
    ])
  })

  it('leaves out people who count zero times', () => {
    const shares = splitByTimes(500, [
      { personId: 'a', times: 0 },
      { personId: 'b', times: 1 },
    ])
    expect(shares).toEqual([{ personId: 'b', times: 1, cents: 500 }])
    expect(splitByTimes(500, [{ personId: 'a', times: 0 }])).toEqual([])
  })

  it('gives leftover cents to everyone about equally often', () => {
    const extra = new Map<string, number>()
    const ids = Array.from({ length: 13 }, (_, index) => String(index))
    // 100 euros for 13 people leaves 3 cents, so each gets one in 3 of 13 expenses.
    for (let i = 0; i < 13_000; i++) {
      const lucky = splitByTimes(10000, once(ids)).filter((share) => share.cents === 770)
      expect(lucky).toHaveLength(3)
      for (const { personId } of lucky) extra.set(personId, (extra.get(personId) ?? 0) + 1)
    }
    for (const id of ids) {
      expect(extra.get(id)).toBeGreaterThan(2700)
      expect(extra.get(id)).toBeLessThan(3300)
    }
  })

  it('always adds up to the amount', () => {
    for (let cents = 1; cents <= 500; cents++) {
      for (let count = 1; count <= 13; count++) {
        const people = Array.from({ length: count }, (_, i) => ({
          personId: String(i),
          times: 1 + ((i * 7 + cents) % 5),
        }))
        const shares = splitByTimes(cents, people)
        expect(shares.reduce((sum, share) => sum + share.cents, 0)).toBe(cents)
      }
    }
  })
})

describe('splitAgain', () => {
  const ids = Array.from({ length: 13 }, (_, index) => String(index))
  const before = expense('0', 10000, ids)

  it('keeps the shares if the amount and the people stay the same', () => {
    expect(splitAgain(10000, once(ids), before)).toBe(before.shares)
    const withAbsentee = [...once(ids), { personId: 'x', times: 0 }]
    expect(splitAgain(10000, withAbsentee, before)).toBe(before.shares)
  })

  it('splits again if something changed', () => {
    const total = (shares: { cents: number }[]) => shares.reduce((sum, one) => sum + one.cents, 0)
    expect(total(splitAgain(5000, once(ids), before))).toBe(5000)
    expect(splitAgain(10000, once(ids.slice(1)), before)).toHaveLength(12)
    expect(splitAgain(10000, once([...ids, 'x']), before)).toHaveLength(14)
    expect(total(splitAgain(10000, once(ids)))).toBe(10000)
  })

  it('splits again if the same people count differently', () => {
    const two = expense('0', 900, ['0', '1'])
    const changed = [
      { personId: '0', times: 1 },
      { personId: '1', times: 2 },
    ]
    expect(splitAgain(900, changed, two).map((share) => share.cents)).toEqual([300, 600])
  })
})

it('finds both payers and sharers', () => {
  const people = peopleInExpenses([expense('a', 500, ['b']), expense('b', 500, ['b', 'c'])])
  expect([...people].sort()).toEqual(['a', 'b', 'c'])
})

describe('calculateBalances', () => {
  it('subtracts shares from payments', () => {
    const balances = calculateBalances(
      ['a', 'b', 'c'],
      [expense('a', 3000, ['a', 'b', 'c']), expense('b', 1000, ['a', 'b'])],
    )
    expect(balances).toEqual([
      { personId: 'a', cents: 1500 },
      { personId: 'b', cents: -500 },
      { personId: 'c', cents: -1000 },
    ])
  })

  it('handles a payer who does not share the expense', () => {
    expect(calculateBalances(['a', 'b'], [expense('a', 500, ['b'])])).toEqual([
      { personId: 'a', cents: 500 },
      { personId: 'b', cents: -500 },
    ])
  })
})

it('tells what an expense does to a balance', () => {
  const beer = expense('a', 10000, ['a', 'b', 'c'])
  expect(effectOn('a', beer)).toBe(6666)
  expect(effectOn('b', beer)).toBe(-3333)
  expect(effectOn('x', beer)).toBe(0)

  // Together, these are exactly the balance.
  const expenses = [beer, expense('b', 1000, ['a']), expense('c', 777, ['a', 'b', 'c'])]
  for (const { personId, cents } of calculateBalances(['a', 'b', 'c'], expenses)) {
    expect(expenses.reduce((sum, one) => sum + effectOn(personId, one), 0)).toBe(cents)
  }
})

it('tells what someone paid and used', () => {
  const expenses = [expense('a', 3000, ['a', 'b', 'c']), expense('b', 1000, ['b', 'c'])]
  expect(totalsFor('a', expenses)).toEqual({ total: 4000, paid: 3000, share: 1000 })
  expect(totalsFor('c', expenses)).toEqual({ total: 4000, paid: 0, share: 1500 })
  expect(totalsFor('x', expenses)).toEqual({ total: 4000, paid: 0, share: 0 })
})

describe('settle', () => {
  it('returns no payments when everyone is even', () => {
    expect(settle([{ personId: 'a', cents: 0 }])).toEqual([])
  })

  it('leaves out people who are even', () => {
    const balances = [
      { personId: 'even', cents: 0 },
      { personId: 'owes', cents: -500 },
      { personId: 'gets', cents: 500 },
    ]
    expect(settle(balances)).toEqual([{ fromId: 'owes', toId: 'gets', cents: 500 }])
  })

  it('starts with the largest debt and the largest credit', () => {
    const balances = [
      { personId: 'gets little', cents: 100 },
      { personId: 'gets much', cents: 900 },
      { personId: 'owes little', cents: -200 },
      { personId: 'owes much', cents: -800 },
    ]
    expect(settle(balances)).toEqual([
      { fromId: 'owes much', toId: 'gets much', cents: 800 },
      { fromId: 'owes little', toId: 'gets much', cents: 100 },
      { fromId: 'owes little', toId: 'gets little', cents: 100 },
    ])
  })

  it('brings every balance to zero', () => {
    const balances = calculateBalances(
      ['a', 'b', 'c', 'd'],
      [
        expense('a', 10000, ['a', 'b', 'c']),
        expense('b', 7777, ['a', 'b', 'c', 'd']),
        expense('d', 1, ['c']),
      ],
    )
    const totals = new Map(balances.map((b) => [b.personId, b.cents]))
    for (const payment of settle(balances)) {
      expect(payment.cents).toBeGreaterThan(0)
      totals.set(payment.fromId, totals.get(payment.fromId)! + payment.cents)
      totals.set(payment.toId, totals.get(payment.toId)! - payment.cents)
    }
    expect([...totals.values()]).toEqual([0, 0, 0, 0])
  })
})

it('gives the right results for an example with four people', () => {
  const ids = ['anna', 'bram', 'cas', 'daan']
  const example = (payerId: string, cents: number, times: number[], chances: number[] = []) => ({
    ...expense(payerId, cents, []),
    shares: splitByTimes(
      cents,
      ids.map((personId, index) => ({ personId, times: times[index]! })),
      () => chances.shift() ?? 0,
    ),
  })
  const drinks = example('bram', 3500, [1, 2, 4, 0])
  // With these chances, Bram and Daan are drawn.
  const dinner = example('cas', 20000, [0, 1, 1, 1], [0, 0.9])
  expect(drinks.shares.map((share) => share.cents)).toEqual([500, 1000, 2000])
  expect(dinner.shares.map((share) => share.cents)).toEqual([6667, 6666, 6667])

  const balances = calculateBalances(ids, [example('anna', 20000, [1, 1, 1, 1]), drinks, dinner])
  expect(balances.map((balance) => balance.cents)).toEqual([14500, -9167, 6334, -11667])
  expect(settle(balances)).toEqual([
    { fromId: 'daan', toId: 'anna', cents: 11667 },
    { fromId: 'bram', toId: 'anna', cents: 2833 },
    { fromId: 'bram', toId: 'cas', cents: 6334 },
  ])
})

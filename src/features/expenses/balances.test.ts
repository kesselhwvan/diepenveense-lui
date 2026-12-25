import { describe, expect, it } from 'vitest'
import { calculateBalances, effectOn, peopleInExpenses, settle, splitByTimes, totalsFor } from './balances'
import type { Expense } from './types'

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
    cents,
    description: '',
    date: '2026-01-01',
    shares: splitByTimes(cents, once(sharedBy)),
  }
}

describe('splitByTimes', () => {
  it('splits equally and hands out leftover cents', () => {
    const shares = splitByTimes(10000, once(['a', 'b', 'c']))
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

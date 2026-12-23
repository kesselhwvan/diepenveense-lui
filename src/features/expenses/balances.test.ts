import { describe, expect, it } from 'vitest'
import { calculateBalances, settle, splitEqually } from './balances'
import type { Expense } from './types'

function expense(payerId: string, cents: number, sharedBy: string[]): Expense {
  return {
    id: 'x',
    tripId: 't',
    payerId,
    cents,
    description: '',
    date: '2026-01-01',
    shares: splitEqually(cents, sharedBy),
  }
}

describe('splitEqually', () => {
  it('hands out leftover cents', () => {
    expect(splitEqually(10000, ['a', 'b', 'c']).map((s) => s.cents)).toEqual([3334, 3333, 3333])
  })

  it('always adds up to the amount', () => {
    const people = Array.from({ length: 13 }, (_, i) => String(i))
    for (let cents = 1; cents <= 500; cents++) {
      for (let count = 1; count <= people.length; count++) {
        const shares = splitEqually(cents, people.slice(0, count))
        expect(shares.reduce((sum, s) => sum + s.cents, 0)).toBe(cents)
      }
    }
  })

  it('returns nothing when nobody shares', () => {
    expect(splitEqually(100, [])).toEqual([])
  })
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

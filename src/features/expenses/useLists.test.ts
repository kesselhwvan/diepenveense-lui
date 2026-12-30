import { expect, it } from 'vitest'
import type { Lists } from '../../data/expenses'
import type { WaitingExpense } from '../../data/saveExpense'
import type { Expense, Trip } from './types'
import { withWaiting } from './useLists'

const expense = (id: string, date: string) => ({ id, tripId: 'open', date }) as Expense
const data = {
  currentPersonId: 'a',
  trips: [
    { id: 'open', readyIds: ['a', 'b'] as string[] },
    { id: 'settled', settled: true, readyIds: ['a'] as string[] },
  ] as Trip[],
  expenses: [expense('1', '2027-01-09'), expense('2', '2027-01-07')],
} as Lists
const wait = (id: string, changed: Partial<WaitingExpense> = {}, tripId = 'open') =>
  ({ id, personId: 'a', isEdited: false, expense: { tripId, date: '2027-01-08' }, ...changed }) as WaitingExpense

const shown = (...waiting: WaitingExpense[]) =>
  withWaiting(data, waiting).expenses.map((other) => `${other.id} ${other.waiting ?? ''}`.trim())

it('puts what waits between the others by date', () => {
  expect(shown(wait('3'))).toEqual(['1', '3 connection', '2'])
  expect(shown(wait('3', { problem: 'someoneLeft' }))).toEqual(['1', '3 refused', '2'])
})

it('is not ready while something waits', () => {
  const ready = (...waiting: WaitingExpense[]) => withWaiting(data, waiting).trips.map((trip) => trip.readyIds.join())
  expect(ready(wait('3'))).toEqual(['b', 'a'])
  expect(ready(wait('3', { personId: 'b' }))).toEqual(['a,b', 'a'])
})

it('leaves out what is already there, of someone else, or for a settled list', () => {
  expect(shown(wait('1'), wait('3', { personId: 'b' }), wait('4', {}, 'settled'))).toEqual(['1', '2'])
  expect(withWaiting(data, [])).toBe(data)
})

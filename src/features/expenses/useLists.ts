import { useMemo, useSyncExternalStore } from 'react'
import { useStore } from '../../components/useStore'
import { lists, type Lists } from '../../data/expenses'
import { getWaiting, subscribeWaiting, type WaitingExpense } from '../../data/saveExpense'
import { isOpen, withoutReady } from './types'

/** The lists, with the expenses that are still only on this phone. */
export function useLists() {
  const state = useStore(lists)
  const waiting = useSyncExternalStore(subscribeWaiting, getWaiting)
  const data = useMemo(() => state.data && withWaiting(state.data, waiting), [state.data, waiting])
  return { ...state, data }
}

export function withWaiting(data: Lists, waiting: WaitingExpense[]): Lists {
  const knownIds = new Set(data.expenses.map((expense) => expense.id))
  const openIds = new Set(data.trips.filter(isOpen).map((trip) => trip.id))
  const added = waiting.filter(
    ({ id, personId, expense }) =>
      personId === data.currentPersonId && openIds.has(expense.tripId) && !knownIds.has(id),
  )
  if (added.length === 0) return data
  return {
    ...data,
    trips: added.reduce(
      (trips, { expense }) => withoutReady(trips, expense.tripId, data.currentPersonId),
      data.trips,
    ),
    expenses: [
      ...added.map(({ id, personId, expense, problem }) => ({
        ...expense,
        id,
        enteredById: personId,
        // What the first version on the server will be.
        version: 1,
        editorId: null,
        waiting: problem ? ('refused' as const) : ('connection' as const),
      })),
      ...data.expenses,
    ].sort((a, b) => b.date.localeCompare(a.date)),
  }
}

import { useSyncExternalStore } from 'react'
import { deleteExpense, getWaiting, subscribeWaiting, type Problem } from '../../data/saveExpense'
import type { Lists } from '../../data/expenses'
import { formatCents } from './money'

const reasons: Record<Problem, string> = {
  closed: 'De lijst is al verrekend of verwijderd.',
  notOnList: 'Je staat niet meer op de lijst.',
  someoneLeft: 'Iemand in deze uitgave staat niet meer op de lijst.',
  changed: 'Iemand anders heeft deze uitgave al gewijzigd.',
  unknown: 'De uitgave klopt niet.',
}

interface RefusedExpensesProps {
  data: Lists
  /** Only of this list. */
  tripId?: string
}

/** Expenses from this phone that could not be added anymore, so nothing gets lost unnoticed. */
export function RefusedExpenses({ data, tripId }: RefusedExpensesProps) {
  const refused = useSyncExternalStore(subscribeWaiting, getWaiting).filter(
    ({ problem, personId, expense }) =>
      problem && personId === data.currentPersonId && (!tripId || expense.tripId === tripId),
  )
  return refused.map(({ id, expense, problem }) => {
    const tripName = data.trips.find((trip) => trip.id === expense.tripId)?.name
    return (
      <section key={id} className="notice refused">
        <strong>
          Niet toegevoegd: {expense.description}, {formatCents(expense.cents)}
        </strong>
        <p>
          {!tripId && tripName && `${tripName}: `}
          {reasons[problem!]}
        </p>
        <button
          className="button secondary"
          type="button"
          onClick={() => {
            if (window.confirm(`${expense.description} weggooien?`)) void deleteExpense(id)
          }}
        >
          Weggooien
        </button>
      </section>
    )
  })
}

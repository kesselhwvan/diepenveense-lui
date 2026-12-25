import { Link } from 'react-router'
import { personName } from '../groups/personName'
import type { Person } from '../groups/types'
import { effectOn } from './balances'
import { formatBalance, formatCents } from './money'
import type { Expense } from './types'

interface ExpenseListProps {
  expenses: Expense[]
  members: Person[]
  currentPersonId: string
}

export function ExpenseList({ expenses, members, currentPersonId }: ExpenseListProps) {
  if (expenses.length === 0) return <p>Nog geen uitgaven.</p>
  return (
    <ul className="list">
      {expenses.map((expense) => {
        const effect = effectOn(currentPersonId, expense)
        return (
          <li key={expense.id}>
            <Link
              className="list-row expense-row"
              to={`/expenses/${expense.tripId}/expense/${expense.id}`}
            >
              <span className="expense-text">
                <strong>{expense.description || 'Uitgave'}</strong>
                <small className="paid-for">
                  <span>{personName(members, expense.payerId)}</span>
                  <span>
                    betaalde voor {expense.shares.length}/{members.length}
                  </span>
                </small>
              </span>
              <span className="amount">
                {formatCents(expense.cents)}
                {effect !== 0 && (
                  <small className={effect > 0 ? 'positive' : 'negative'}>
                    {formatBalance(effect)}
                  </small>
                )}
              </span>
              <span aria-hidden="true">›</span>
            </Link>
          </li>
        )
      })}
    </ul>
  )
}

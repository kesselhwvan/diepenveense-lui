import { Link } from 'react-router'
import { formatCents } from './money'
import { personName } from './personName'
import type { Expense, ExpenseShare, Person } from './types'

interface ExpenseListProps {
  expenses: Expense[]
  members: Person[]
  /** Makes each expense open its edit page. */
  editable: boolean
}

export function ExpenseList({ expenses, members, editable }: ExpenseListProps) {
  if (expenses.length === 0) return <p>Nog geen uitgaven.</p>
  return (
    <ul className="list">
      {expenses.map((expense) => (
        <li key={expense.id}>
          {editable ? (
            <Link className="list-row" to={`/expenses/${expense.tripId}/expense/${expense.id}`}>
              <ExpenseSummary expense={expense} members={members} />
              <span aria-hidden="true">›</span>
            </Link>
          ) : (
            <div className="list-row">
              <ExpenseSummary expense={expense} members={members} />
            </div>
          )}
        </li>
      ))}
    </ul>
  )
}

function ExpenseSummary({ expense, members }: { expense: Expense; members: Person[] }) {
  return (
    <>
      <span className="expense-text">
        <strong>{expense.description || 'Uitgave'}</strong>
        <small>
          {personName(members, expense.payerId)} betaalde voor{' '}
          {expense.shares.map((share) => shareLabel(share, members)).join(', ')}
        </small>
        <small>{formatDate(expense.date)}</small>
      </span>
      <span className="amount">{formatCents(expense.cents)}</span>
    </>
  )
}

function shareLabel(share: ExpenseShare, members: Person[]): string {
  const name = personName(members, share.personId)
  return share.times === 1 ? name : `${name} ${share.times}×`
}

function formatDate(date: string): string {
  return new Date(`${date}T00:00`).toLocaleDateString('nl-NL', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

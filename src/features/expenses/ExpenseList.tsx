import { formatCents } from './money'
import { personName } from './personName'
import type { Expense, Person } from './types'

export function ExpenseList({ expenses, members }: { expenses: Expense[]; members: Person[] }) {
  if (expenses.length === 0) return <p>Nog geen uitgaven.</p>
  return (
    <ul className="list">
      {expenses.map((expense) => (
        <li key={expense.id} className="list-row">
          <span>
            <strong>{expense.description || 'Uitgave'}</strong>
            <small>
              {personName(members, expense.payerId)} betaalde voor{' '}
              {expense.shares.map((share) => personName(members, share.personId)).join(', ')}
            </small>
            <small>{formatDate(expense.date)}</small>
          </span>
          <span className="amount">{formatCents(expense.cents)}</span>
        </li>
      ))}
    </ul>
  )
}

function formatDate(date: string): string {
  return new Date(`${date}T00:00`).toLocaleDateString('nl-NL', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

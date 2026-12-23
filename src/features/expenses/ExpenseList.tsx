import { formatCents } from './money'
import { personName } from './personName'
import type { Expense, ExpenseShare, Person } from './types'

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
              {expense.shares.map((share) => shareLabel(share, members)).join(', ')}
            </small>
            <small>{formatDate(expense.date)}</small>
          </span>
          <span className="amount">{formatCents(expense.cents)}</span>
        </li>
      ))}
    </ul>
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

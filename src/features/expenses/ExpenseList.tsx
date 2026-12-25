import { Link } from 'react-router'
import { formatDay } from '../../components/days'
import { formatCents } from './money'
import { formatPercent } from './percent'
import { personName } from '../groups/personName'
import type { Person } from '../groups/types'
import type { Expense, ExpenseShare } from './types'

interface ExpenseListProps {
  expenses: Expense[]
  members: Person[]
  /** Makes the expenses open their edit page. */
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
  // Shown if it is not the payer, so people know whom to ask.
  const enteredBy = members.find(
    (member) => member.id === expense.enteredById && member.id !== expense.payerId,
  )
  return (
    <>
      <span className="expense-text">
        <strong>{expense.description || 'Uitgave'}</strong>
        <small>
          {personName(members, expense.payerId)} betaalde voor{' '}
          {isForEveryone(expense, members)
            ? 'iedereen'
            : expense.shares.map((share) => shareLabel(share, expense.inPercent, members)).join(', ')}
        </small>
        <small>
          {formatDay(expense.date, { day: 'numeric', month: 'short', year: 'numeric' })}
          {enteredBy && `, ingevoerd door ${enteredBy.name}`}
        </small>
      </span>
      <span className="amount">{formatCents(expense.cents)}</span>
    </>
  )
}

/** Whether everyone on the list pays the same. */
export function isForEveryone({ shares, inPercent }: Expense, members: Person[]): boolean {
  const times = shares.map((share) => share.times)
  // With percentages, 33,34% and 33,33% are as equal as can be.
  const largestDifference = inPercent ? 1 : 0
  return (
    shares.length === members.length &&
    Math.max(...times) - Math.min(...times) <= largestDifference
  )
}

function shareLabel(share: ExpenseShare, inPercent: boolean, members: Person[]): string {
  const name = personName(members, share.personId)
  if (inPercent) return `${name} ${formatPercent(share.times)}`
  return share.times === 1 ? name : `${name} ${share.times}×`
}

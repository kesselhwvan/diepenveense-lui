import { Link } from 'react-router'
import { formatDay } from '../../components/days'
import { formatCents } from './money'
import { personName } from '../groups/personName'
import type { Person } from '../groups/types'
import type { Expense } from './types'

interface ExpenseListProps {
  expenses: Expense[]
  members: Person[]
  currentPersonId: string
  /** Makes the expenses open their edit page. */
  editable: boolean
}

export function ExpenseList({ expenses, members, currentPersonId, editable }: ExpenseListProps) {
  if (expenses.length === 0) return <p>Nog geen uitgaven.</p>
  return (
    <ul className="list">
      {expenses.map((expense) => (
        <li key={expense.id}>
          {editable ? (
            <Link className="list-row expense-row" to={`/expenses/${expense.tripId}/expense/${expense.id}`}>
              <ExpenseSummary
                expense={expense}
                members={members}
                includesYou={expense.shares.some((share) => share.personId === currentPersonId)}
              />
              <span aria-hidden="true">›</span>
            </Link>
          ) : (
            <div className="list-row expense-row">
              <ExpenseSummary
                expense={expense}
                members={members}
                includesYou={expense.shares.some((share) => share.personId === currentPersonId)}
              />
            </div>
          )}
        </li>
      ))}
    </ul>
  )
}

interface ExpenseSummaryProps {
  expense: Expense
  members: Person[]
  /** Whether the current person shares this expense. */
  includesYou: boolean
}

function ExpenseSummary({ expense, members, includesYou }: ExpenseSummaryProps) {
  // Shown if it is not the payer, so people know whom to ask.
  const enteredBy = members.find(
    (member) => member.id === expense.enteredById && member.id !== expense.payerId,
  )
  return (
    <>
      <span className="expense-text">
        <strong>{expense.description || 'Uitgave'}</strong>
        <small className="paid-for">
          <span>{personName(members, expense.payerId)}</span>
          <span>
            voor {expense.shares.length}/{members.length}
            {includesYou && <strong> (incl. jou)</strong>}
          </span>
        </small>
        {enteredBy && <small>Ingevoerd door {enteredBy.name}</small>}
        <small>
          {formatDay(expense.date, { day: 'numeric', month: 'long', year: 'numeric' })}
        </small>
      </span>
      <span className="amount">{formatCents(expense.cents)}</span>
    </>
  )
}

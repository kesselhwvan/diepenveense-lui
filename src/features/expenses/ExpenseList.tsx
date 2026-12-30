import { memo, useEffect } from 'react'
import { Link } from 'react-router'
import { lists } from '../../data/expenses'
import { LockIcon } from '../groups/LockIcon'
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

const checkAgainAfter = 15 * 1000

/** Like its rows, only made again if something changed, because a list can have hundreds. */
export const ExpenseList = memo(function ExpenseList({
  expenses,
  members,
  currentPersonId,
}: ExpenseListProps) {
  // A phone that is gone lets go without telling.
  const isSomeoneBusy = expenses.some((expense) => expense.editorId !== null)
  useEffect(() => {
    if (!isSomeoneBusy) return
    const timer = window.setInterval(() => void lists.refresh(), checkAgainAfter)
    return () => window.clearInterval(timer)
  }, [isSomeoneBusy])

  if (expenses.length === 0) return <p>Nog geen uitgaven.</p>
  return (
    <ul className="list">
      {expenses.map((expense) => (
        <li key={expense.id}>
          <ExpenseRow expense={expense} members={members} currentPersonId={currentPersonId} />
        </li>
      ))}
    </ul>
  )
})

interface ExpenseRowProps {
  expense: Expense
  members: Person[]
  currentPersonId: string
}

const ExpenseRow = memo(function ExpenseRow({
  expense,
  members,
  currentPersonId,
}: ExpenseRowProps) {
  const effect = effectOn(currentPersonId, expense)
  const { editorId } = expense
  const isTaken = editorId !== null && editorId !== currentPersonId
  const content = (
    <>
      <span className="expense-text">
        <strong>{expense.description || 'Uitgave'}</strong>
        <small className="paid-for">
          {isTaken ? (
            <span>{personName(members, editorId)} is dit aan het wijzigen</span>
          ) : (
            <>
              <span>{personName(members, expense.payerId)}</span>
              <span>
                betaalde voor {expense.shares.length}/{members.length}
              </span>
            </>
          )}
        </small>
      </span>
      <span className="amount">
        {formatCents(expense.cents)}
        {effect !== 0 && (
          <small className={effect > 0 ? 'positive' : 'negative'}>{formatBalance(effect)}</small>
        )}
      </span>
    </>
  )

  if (isTaken) {
    return (
      <div className="list-row expense-row taken">
        {content}
        <LockIcon locked />
      </div>
    )
  }
  return (
    <Link
      className="list-row expense-row"
      to={`/expenses/${expense.tripId}/expense/${expense.id}`}
    >
      {content}
      <span aria-hidden="true">›</span>
    </Link>
  )
})

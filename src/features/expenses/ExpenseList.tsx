import { memo, useDeferredValue, useEffect } from 'react'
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
// More than fit on a screen. The others follow right after.
const drawnFirst = 15
// As in app.css, with the line in between.
const rowHeight = 4.25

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

  const drawn = useDeferredValue(Infinity, drawnFirst)

  if (expenses.length === 0) return <p>Nog geen uitgaven.</p>
  return (
    // At once as high as it will be, so going back ends at the same place.
    <ul className="list" style={{ minHeight: `${expenses.length * rowHeight}rem` }}>
      {expenses.slice(0, drawn).map((expense) => (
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
          ) : expense.waiting ? (
            <span>
              {expense.waiting === 'refused' ? 'Kon niet worden toegevoegd' : 'Wacht op verbinding'}
            </span>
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
      {/* The amounts show once it is really on the list. */}
      {!expense.waiting && (
        <span className="amount">
          {formatCents(expense.cents)}
          {effect !== 0 && (
            <small className={effect > 0 ? 'positive' : 'negative'}>{formatBalance(effect)}</small>
          )}
        </span>
      )}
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
      className={`list-row expense-row ${expense.waiting ? 'waiting' : ''}`}
      to={`/expenses/${expense.tripId}/expense/${expense.id}`}
    >
      {content}
      <span aria-hidden="true">›</span>
    </Link>
  )
})

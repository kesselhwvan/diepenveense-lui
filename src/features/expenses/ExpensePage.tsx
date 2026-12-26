import { useId, useRef, useState } from 'react'
import { Navigate, useParams } from 'react-router'
import { Page } from '../../components/Page'
import { useGoBack } from '../../components/useGoBack'
import { useStore } from '../../components/useStore'
import { closedExpenses, deleteExpense, lists, saveExpense } from '../../data/expenses'
import { personName } from '../groups/personName'
import { canOpen, isMember } from '../groups/types'
import { ExpenseDetails } from './ExpenseDetails'
import { ExpenseForm } from './ExpenseForm'
import { isOpen, type Expense } from './types'

/** Adds an expense, or shows one if the address contains an expense. */
export function ExpensePage() {
  const { tripId = '', expenseId } = useParams()
  const back = `/expenses/${tripId}`
  const goBack = useGoBack(back)
  const formId = useId()
  const [busy, setBusy] = useState(false)
  const { data, failed, isLatest } = useStore(lists)
  const trip = data?.trips.find((other) => other.id === tripId)
  const isClosed = trip !== undefined && !isOpen(trip)
  const closed = useStore(isClosed ? closedExpenses(tripId) : null)

  // Stays on the screen while it is being deleted.
  const shown = useRef<Expense>(undefined)
  const expenses = isClosed ? closed.data : data?.expenses
  shown.current = expenses?.find((other) => other.id === expenseId) ?? shown.current
  const expense = shown.current
  const title = expenseId ? 'Uitgave wijzigen' : 'Uitgave toevoegen'

  if (failed || closed.failed) {
    return (
      <Page title={title} back={back}>
        <p>Deze lijst kon niet worden geladen.</p>
      </Page>
    )
  }
  const isFound =
    trip && canOpen(trip, data!.currentPersonId) && (expenseId ? expense : !isClosed)
  if (!isFound) {
    if (!isLatest || !closed.isLatest) return <Page title={title} back={back} loading />
    // The page of the list tells what is going on.
    return <Navigate to={back} replace />
  }

  const enteredById = expense?.enteredById
  const enteredBy =
    enteredById && enteredById !== expense.payerId
      ? `Ingevoerd door ${personName(data!.people, enteredById)}`
      : undefined

  if (isClosed) {
    return (
      <Page title={expense!.description || 'Uitgave'} subtitle={enteredBy} back={back}>
        <ExpenseDetails expense={expense!} members={trip.members} />
      </Page>
    )
  }

  // Only an admin gets this far without being on the list.
  const asAdmin = !isMember(trip, data!.currentPersonId)

  return (
    <Page
      title={asAdmin ? `${title} (admin)` : title}
      subtitle={enteredBy}
      back={back}
      stickyTitle
      action={
        <button className="button small" type="submit" form={formId} disabled={busy}>
          Opslaan
        </button>
      }
    >
      <ExpenseForm
        id={formId}
        busy={busy}
        onBusy={setBusy}
        trip={trip}
        currentPersonId={data!.currentPersonId}
        expense={expense}
        asAdmin={asAdmin}
        onSave={async (changed) => {
          await saveExpense(changed, expenseId)
          goBack()
        }}
        onDelete={
          expense &&
          (async () => {
            await deleteExpense(expense.id)
            goBack()
          })
        }
      />
    </Page>
  )
}

import { useRef } from 'react'
import { Navigate, useParams } from 'react-router'
import { Page } from '../../components/Page'
import { useGoBack } from '../../components/useGoBack'
import { useStore } from '../../components/useStore'
import { deleteExpense, lists, saveExpense } from '../../data/expenses'
import { ExpenseForm } from './ExpenseForm'
import { canOpen, isMember } from '../groups/types'
import { type Expense } from './types'

/** Adds an expense, or edits one if the address contains an expense. */
export function ExpensePage() {
  const { tripId = '', expenseId } = useParams()
  const back = `/expenses/${tripId}`
  const goBack = useGoBack(back)
  const { data, failed, isLatest } = useStore(lists)
  const title = expenseId ? 'Uitgave wijzigen' : 'Uitgave toevoegen'

  const trip = data?.trips.find((other) => other.id === tripId)
  // Stays on the screen while it is being deleted.
  const shown = useRef<Expense>(undefined)
  shown.current = data?.expenses.find((other) => other.id === expenseId) ?? shown.current
  const expense = shown.current
  const isFound = trip && canOpen(trip, data!.currentPersonId) && (!expenseId || expense)

  if (failed) {
    return (
      <Page title={title} back={back}>
        <p>Deze lijst kon niet worden geladen.</p>
      </Page>
    )
  }
  if (!isFound || trip.settled || trip.deleted) {
    if (!isLatest) return <Page title={title} back={back} loading />
    // The page of the list tells what is going on.
    return <Navigate to={back} replace />
  }

  // Only an admin gets this far without being on the list.
  const asAdmin = !isMember(trip, data!.currentPersonId)

  return (
    <Page title={asAdmin ? `${title} (admin)` : title} back={back}>
      <ExpenseForm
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

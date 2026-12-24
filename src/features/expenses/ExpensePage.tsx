import { Navigate, useParams } from 'react-router'
import { Page } from '../../components/Page'
import { useGoBack } from '../../components/useGoBack'
import { useLoad } from '../../components/useLoad'
import {
  addExpense,
  deleteExpense,
  getCurrentPersonId,
  getTrip,
  listExpenses,
  updateExpense,
} from '../../data/expenses'
import { ExpenseForm } from './ExpenseForm'
import { canOpen } from './types'

/** Adds an expense, or edits one if the address contains an expense. */
export function ExpensePage() {
  const { tripId = '', expenseId } = useParams()
  const goBack = useGoBack(`/expenses/${tripId}`)
  const loaded = useLoad(
    () => Promise.all([getTrip(tripId), listExpenses(tripId), getCurrentPersonId()]),
    `${tripId}/${expenseId}`,
  )
  const title = expenseId ? 'Uitgave bewerken' : 'Uitgave toevoegen'
  const back = `/expenses/${tripId}`

  if (loaded.status === 'loading') return <Page title={title} back={back} loading />
  if (loaded.status === 'error') {
    return (
      <Page title={title} back={back}>
        <p>Deze lijst kon niet worden geladen.</p>
      </Page>
    )
  }

  const [trip, expenses, currentPersonId] = loaded.data
  const expense = expenses.find((other) => other.id === expenseId)
  if (!trip) return <Page title="Lijst niet gevonden" back={back} />
  if (trip.deleted || !canOpen(trip, currentPersonId)) return <Navigate to={back} replace />
  if (expenseId && !expense) return <Page title="Uitgave niet gevonden" back={back} />
  if (expense && !expense.canEdit) return <Navigate to={back} replace />

  // Only an admin gets this far with an expense that someone else entered.
  const asAdmin = expense !== undefined && expense.enteredById !== currentPersonId

  return (
    <Page title={asAdmin ? `${title} (admin)` : title} back={back}>
      {trip.settled ? (
        <p>Deze lijst is verrekend. Heropen de lijst om iets te wijzigen.</p>
      ) : (
        <ExpenseForm
          trip={trip}
          currentPersonId={currentPersonId}
          expense={expense}
          asAdmin={asAdmin}
          onSave={async (changed) => {
            if (expense) await updateExpense(expense.id, changed)
            else await addExpense(changed)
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
      )}
    </Page>
  )
}

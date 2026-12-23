import { useParams } from 'react-router'
import { Page } from '../../components/Page'
import { useGoBack } from '../../components/useGoBack'
import { useLoad } from '../../components/useLoad'
import {
  addExpense,
  deleteExpense,
  getCurrentPerson,
  getTrip,
  listExpenses,
  updateExpense,
} from '../../data/expenses'
import { ExpenseForm } from './ExpenseForm'

/** Adds an expense, or edits one if the address contains an expense. */
export function ExpensePage() {
  const { tripId = '', expenseId } = useParams()
  const goBack = useGoBack(`/expenses/${tripId}`)
  const loaded = useLoad(
    () => Promise.all([getTrip(tripId), listExpenses(tripId), getCurrentPerson()]),
    `${tripId}/${expenseId}`,
  )
  const title = expenseId ? 'Uitgave bewerken' : 'Uitgave toevoegen'
  const back = { to: `/expenses/${tripId}`, label: 'Lijst' }

  if (loaded.status === 'loading') return <Page title={title} back={back} />
  if (loaded.status === 'error') {
    return (
      <Page title={title} back={back}>
        <p>Deze lijst kon niet worden geladen.</p>
      </Page>
    )
  }

  const [trip, expenses, currentPerson] = loaded.data
  const expense = expenses.find((other) => other.id === expenseId)
  if (!trip) return <Page title="Lijst niet gevonden" back={back} />
  if (expenseId && !expense) return <Page title="Uitgave niet gevonden" back={back} />

  return (
    <Page title={title} back={{ ...back, label: trip.name }}>
      {trip.settled ? (
        <p>Deze lijst is verrekend. Heropen de lijst om iets te wijzigen.</p>
      ) : (
        <ExpenseForm
          trip={trip}
          currentPersonId={currentPerson.id}
          expense={expense}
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

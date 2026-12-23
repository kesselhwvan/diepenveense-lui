import { useParams } from 'react-router'
import { Page } from '../../components/Page'
import { useLeaveForm } from '../../components/useLeaveForm'
import { useLoad } from '../../components/useLoad'
import { addExpense, getCurrentPerson, getTrip } from '../../data/expenses'
import { ExpenseForm } from './ExpenseForm'
import { insideListTrail, listTrail } from './trail'

export function AddExpensePage() {
  const { tripId = '' } = useParams()
  const leaveForm = useLeaveForm(`/expenses/${tripId}`)
  const loaded = useLoad(() => Promise.all([getTrip(tripId), getCurrentPerson()]), tripId)

  if (loaded.status === 'loading') return <Page title="Uitgave toevoegen" trail={listTrail} />
  if (loaded.status === 'error') {
    return (
      <Page title="Uitgave toevoegen" trail={listTrail}>
        <p>Deze lijst kon niet worden geladen.</p>
      </Page>
    )
  }

  const [trip, currentPerson] = loaded.data
  if (!trip) return <Page title="Lijst niet gevonden" trail={listTrail} />

  return (
    <Page title="Uitgave toevoegen" trail={insideListTrail(trip)}>
      <ExpenseForm
        trip={trip}
        currentPersonId={currentPerson.id}
        onSave={async (expense) => {
          await addExpense(expense)
          leaveForm()
        }}
      />
    </Page>
  )
}

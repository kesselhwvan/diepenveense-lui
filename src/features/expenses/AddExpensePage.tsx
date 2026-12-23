import { useNavigate, useParams } from 'react-router'
import { Page } from '../../components/Page'
import { useLoad } from '../../components/useLoad'
import { addExpense, getCurrentPerson, getTrip } from '../../data/expenses'
import { ExpenseForm } from './ExpenseForm'

export function AddExpensePage() {
  const { tripId = '' } = useParams()
  const navigate = useNavigate()
  const loaded = useLoad(() => Promise.all([getTrip(tripId), getCurrentPerson()]), tripId)
  const back = { to: `/expenses/${tripId}`, label: 'Reis' }

  if (loaded.status === 'loading') return <Page title="Uitgave toevoegen" back={back}>{null}</Page>
  if (loaded.status === 'error') {
    return <Page title="Uitgave toevoegen" back={back}><p>Deze reis kon niet worden geladen.</p></Page>
  }

  const [trip, currentPerson] = loaded.data
  if (!trip) {
    return <Page title="Reis niet gevonden" back={{ to: '/expenses', label: 'Reizen' }}>{null}</Page>
  }

  return (
    <Page title="Uitgave toevoegen" back={back}>
      <ExpenseForm
        trip={trip}
        currentPersonId={currentPerson.id}
        onSave={async (expense) => {
          await addExpense(expense)
          navigate(`/expenses/${trip.id}`, { replace: true })
        }}
      />
    </Page>
  )
}

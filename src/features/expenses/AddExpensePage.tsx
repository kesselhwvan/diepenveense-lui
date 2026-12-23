import { useNavigate, useParams } from 'react-router'
import { Page } from '../../components/Page'
import { useLoad } from '../../components/useLoad'
import { addExpense, getCurrentPerson, getTrip } from '../../data/expenses'
import { ExpenseForm } from './ExpenseForm'

export function AddExpensePage() {
  const { tripId = '' } = useParams()
  const navigate = useNavigate()
  const loaded = useLoad(() => Promise.all([getTrip(tripId), getCurrentPerson()]), tripId)
  const back = { to: `/expenses/${tripId}`, label: 'Trip' }

  if (loaded.status === 'loading') return <Page title="Add expense" back={back}>{null}</Page>
  if (loaded.status === 'error') {
    return <Page title="Add expense" back={back}><p>Could not load this trip.</p></Page>
  }

  const [trip, currentPerson] = loaded.data
  if (!trip) {
    return <Page title="Trip not found" back={{ to: '/expenses', label: 'Trips' }}>{null}</Page>
  }

  return (
    <Page title="Add expense" back={back}>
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

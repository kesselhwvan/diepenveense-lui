import { useParams } from 'react-router'
import { Page } from '../../components/Page'
import { useGoBack } from '../../components/useGoBack'
import { useLoad } from '../../components/useLoad'
import {
  getCurrentPerson,
  getTrip,
  listExpenses,
  listPeople,
  updateTrip,
} from '../../data/expenses'
import { peopleInExpenses } from './balances'
import { TripForm } from './TripForm'

export function EditTripPage() {
  const { tripId = '' } = useParams()
  const goBack = useGoBack(`/expenses/${tripId}`)
  const loaded = useLoad(
    () =>
      Promise.all([getTrip(tripId), listExpenses(tripId), listPeople(), getCurrentPerson()]),
    tripId,
  )
  const title = 'Lijst bewerken'
  const back = { to: `/expenses/${tripId}`, label: 'Lijst' }

  if (loaded.status === 'loading') return <Page title={title} back={back} />
  if (loaded.status === 'error') {
    return (
      <Page title={title} back={back}>
        <p>Deze lijst kon niet worden geladen.</p>
      </Page>
    )
  }

  const [trip, expenses, people, currentPerson] = loaded.data
  if (!trip) return <Page title="Lijst niet gevonden" back={back} />

  return (
    <Page title={title} back={{ ...back, label: trip.name }}>
      {trip.settled ? (
        <p>Deze lijst is verrekend. Heropen de lijst om iets te wijzigen.</p>
      ) : (
        <TripForm
          people={people}
          currentPersonId={currentPerson.id}
          trip={trip}
          peopleWithExpenses={peopleInExpenses(expenses)}
          submitLabel="Opslaan"
          onSave={async (name, members) => {
            await updateTrip(trip.id, name, members)
            goBack()
          }}
        />
      )}
    </Page>
  )
}

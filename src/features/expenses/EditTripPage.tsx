import { Navigate, useParams } from 'react-router'
import { Page } from '../../components/Page'
import { useGoBack } from '../../components/useGoBack'
import { useLoad } from '../../components/useLoad'
import {
  getCurrentPersonId,
  getTrip,
  listExpenses,
  listPeople,
  updateTrip,
} from '../../data/expenses'
import { peopleInExpenses } from './balances'
import { TripForm } from './TripForm'
import { isMember } from './types'

export function EditTripPage() {
  const { tripId = '' } = useParams()
  const goBack = useGoBack(`/expenses/${tripId}`)
  const loaded = useLoad(
    () =>
      Promise.all([getTrip(tripId), listExpenses(tripId), listPeople(), getCurrentPersonId()]),
    tripId,
  )
  const title = 'Lijst bewerken'
  const back = { to: `/expenses/${tripId}`, label: 'Lijst' }

  if (loaded.status === 'loading') return <Page title={title} back={back} loading />
  if (loaded.status === 'error') {
    return (
      <Page title={title} back={back}>
        <p>Deze lijst kon niet worden geladen.</p>
      </Page>
    )
  }

  const [trip, expenses, people, currentPersonId] = loaded.data
  if (!trip) return <Page title="Lijst niet gevonden" back={back} />
  if (!isMember(trip, currentPersonId)) return <Navigate to={back.to} replace />

  return (
    <Page title={title} back={{ ...back, label: trip.name }}>
      {trip.settled ? (
        <p>Deze lijst is verrekend. Heropen de lijst om iets te wijzigen.</p>
      ) : (
        <TripForm
          people={people}
          currentPersonId={currentPersonId}
          trip={trip}
          peopleWithExpenses={peopleInExpenses(expenses)}
          submitLabel="Opslaan"
          onSave={async (name, memberIds) => {
            const before = trip.members.map((member) => member.id)
            await updateTrip(
              trip.id,
              name,
              memberIds.filter((id) => !before.includes(id)),
              before.filter((id) => !memberIds.includes(id)),
            )
            goBack()
          }}
        />
      )}
    </Page>
  )
}

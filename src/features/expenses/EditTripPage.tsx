import { Navigate, useParams } from 'react-router'
import { Page } from '../../components/Page'
import { useGoBack } from '../../components/useGoBack'
import { useStore } from '../../components/useStore'
import { lists, setTripLocked, updateTrip, type Lists } from '../../data/expenses'
import { GroupForm } from '../groups/GroupForm'
import { LockButton } from '../groups/LockButton'
import { canOpen } from '../groups/types'
import { peopleInExpenses } from './balances'
import { isOpen, type Trip } from './types'

export function EditTripPage() {
  const { tripId = '' } = useParams()
  const { data, failed, isLatest } = useStore(lists)
  const title = 'Lijst wijzigen'
  const back = `/expenses/${tripId}`

  if (failed) {
    return (
      <Page title={title} back={back}>
        <p>Deze lijst kon niet worden geladen.</p>
      </Page>
    )
  }
  const trip = data?.trips.find((other) => other.id === tripId)
  if (!data || !trip || !isOpen(trip) || !canOpen(trip, data.currentPersonId)) {
    if (!isLatest) return <Page title={title} back={back} loading />
    return <Navigate to={back} replace />
  }

  return (
    <Page
      title={title}
      back={back}
      action={
        <LockButton locked={trip.locked} onLock={(locked) => setTripLocked(tripId, locked)} />
      }
    >
      <EditTrip trip={trip} data={data} />
    </Page>
  )
}

function EditTrip({ trip, data }: { trip: Trip; data: Lists }) {
  const goBack = useGoBack(`/expenses/${trip.id}`)
  // Without these people, the balances would no longer add up.
  const fixedIds = peopleInExpenses(data.expenses.filter((expense) => expense.tripId === trip.id))

  return (
    <GroupForm
      noun="lijst"
      people={data.people}
      currentPersonId={data.currentPersonId}
      group={trip}
      isLocked={trip.locked}
      fixedIds={fixedIds}
      fixedText={fixedIds.size > 0 ? 'Wie in een uitgave staat, kun je niet weghalen.' : undefined}
      onSave={async (name, chosenIds, idsBefore) => {
        await updateTrip(trip.id, name, chosenIds, idsBefore)
        goBack()
      }}
    />
  )
}

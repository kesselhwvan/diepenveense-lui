import { useState } from 'react'
import { Navigate, useParams } from 'react-router'
import { Page } from '../../components/Page'
import { useGoBack } from '../../components/useGoBack'
import { useStore } from '../../components/useStore'
import { lists, updateTrip, type Lists } from '../../data/expenses'
import { peopleInExpenses } from './balances'
import { TripForm } from './TripForm'
import { canOpen, isOpen, memberIds, type Trip } from './types'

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
    <Page title={title} back={back}>
      <EditTrip trip={trip} data={data} />
    </Page>
  )
}

function EditTrip({ trip, data }: { trip: Trip; data: Lists }) {
  const goBack = useGoBack(`/expenses/${trip.id}`)
  // Compared with when the form opened, so someone who joins in the meantime stays.
  const [before] = useState(memberIds(trip))

  return (
    <TripForm
      people={data.people}
      currentPersonId={data.currentPersonId}
      trip={trip}
      peopleWithExpenses={peopleInExpenses(
        data.expenses.filter((expense) => expense.tripId === trip.id),
      )}
      onSave={async (name, chosenIds) => {
        await updateTrip(
          trip.id,
          name,
          chosenIds.filter((id) => !before.includes(id)),
          before.filter((id) => !chosenIds.includes(id)),
        )
        goBack()
      }}
    />
  )
}

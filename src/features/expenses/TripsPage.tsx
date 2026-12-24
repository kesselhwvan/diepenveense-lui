import { LinkList } from '../../components/LinkList'
import { NewButton } from '../../components/NewButton'
import { Page } from '../../components/Page'
import { useLoad } from '../../components/useLoad'
import { getCurrentPersonId, listTrips } from '../../data/expenses'
import { participants } from './personName'
import { isMember, type Trip } from './types'

export function TripsPage() {
  const loaded = useLoad(() => Promise.all([listTrips(), getCurrentPersonId()]), 'trips')

  return (
    <Page title="Wie betaalt wat" hideTitle back="/" loading={loaded.status === 'loading'}>
      <div className="heading-row">
        <h2>Lijsten</h2>
        <NewButton to="/expenses/new" label="Nieuwe lijst" />
      </div>
      {loaded.status === 'error' && <p>De lijsten konden niet worden geladen.</p>}
      {loaded.status === 'ready' && (
        <TripsByStatus trips={loaded.data[0]} currentPersonId={loaded.data[1]} />
      )}
    </Page>
  )
}

interface TripsByStatusProps {
  trips: Trip[]
  currentPersonId: string
}

function TripsByStatus({ trips, currentPersonId }: TripsByStatusProps) {
  const isMine = (trip: Trip) => isMember(trip, currentPersonId)
  const open = trips.filter((trip) => !trip.deleted && !trip.settled)
  const current = open.filter(isMine)
  const joinable = open.filter((trip) => !isMine(trip))
  // Someone who may delete a list can also find it here without being on it.
  const closed = trips.filter((trip) => isMine(trip) || trip.canDelete)
  const settled = closed.filter((trip) => !trip.deleted && trip.settled)
  const deleted = closed.filter((trip) => trip.deleted)

  return (
    <>
      <TripList trips={current} emptyText="Nog geen lijsten. Maak er een met de plusknop." />
      {joinable.length > 0 && (
        <>
          <h2>Lijsten waar je niet op staat</h2>
          <TripList trips={joinable} />
        </>
      )}
      <details className="archive">
        <summary>Verrekend ({settled.length})</summary>
        <TripList trips={settled} emptyText="Verrekende lijsten komen hier te staan." />
      </details>
      <details className="archive">
        <summary>Prullenbak ({deleted.length})</summary>
        <TripList trips={deleted} emptyText="Verwijderde lijsten komen hier te staan." />
      </details>
    </>
  )
}

function TripList({ trips, emptyText }: { trips: Trip[]; emptyText?: string }) {
  if (trips.length === 0) return <p>{emptyText}</p>
  return (
    <LinkList
      items={trips.map((trip) => ({
        to: `/expenses/${trip.id}`,
        title: trip.name,
        subtitle: participants(trip),
      }))}
    />
  )
}

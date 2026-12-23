import { Link } from 'react-router'
import { LinkList } from '../../components/LinkList'
import { Page } from '../../components/Page'
import { useLoad } from '../../components/useLoad'
import { getCurrentPersonId, listTrips } from '../../data/expenses'
import { isMember, type Trip } from './types'

export function TripsPage() {
  const loaded = useLoad(() => Promise.all([listTrips(), getCurrentPersonId()]), 'trips')

  return (
    <Page title="Wie betaalt wat" back={{ to: '/', label: 'Diensten' }} loading={loaded.status === 'loading'}>
      <div className="heading-row">
        <h2>Lijsten</h2>
        <Link className="round-button" to="/expenses/new" aria-label="Nieuwe lijst">
          +
        </Link>
      </div>
      {loaded.status === 'error' && <p>De lijsten konden niet worden geladen.</p>}
      {loaded.status === 'ready' && (
        <CurrentAndArchivedTrips trips={loaded.data[0]} currentPersonId={loaded.data[1]} />
      )}
    </Page>
  )
}

interface CurrentAndArchivedTripsProps {
  trips: Trip[]
  currentPersonId: string
}

function CurrentAndArchivedTrips({ trips, currentPersonId }: CurrentAndArchivedTripsProps) {
  const mine = trips.filter((trip) => isMember(trip, currentPersonId))
  const current = mine.filter((trip) => !trip.settled)
  const archived = mine.filter((trip) => trip.settled)
  const joinable = trips.filter((trip) => !trip.settled && !mine.includes(trip))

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
        <summary>Archief ({archived.length})</summary>
        <TripList trips={archived} emptyText="Verrekende lijsten komen hier te staan." />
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
        subtitle: trip.members.map((member) => member.name).join(', '),
      }))}
    />
  )
}

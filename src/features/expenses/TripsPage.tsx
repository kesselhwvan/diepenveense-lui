import { Link } from 'react-router'
import { LinkList } from '../../components/LinkList'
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
        <Link className="round-button" to="/expenses/new" aria-label="Nieuwe lijst">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12 5v14M5 12h14" />
          </svg>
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
        subtitle: participants(trip),
      }))}
    />
  )
}

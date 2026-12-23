import { Link } from 'react-router'
import { LinkList } from '../../components/LinkList'
import { Page } from '../../components/Page'
import { useLoad } from '../../components/useLoad'
import { listTrips } from '../../data/expenses'
import type { Trip } from './types'

export function TripsPage() {
  const trips = useLoad(listTrips, 'trips')

  return (
    <Page title="Wie betaalt wat" back={{ to: '/', label: 'Diensten' }}>
      <div className="heading-row">
        <h2>Lijsten</h2>
        <Link className="round-button" to="/expenses/new" aria-label="Nieuwe lijst">
          +
        </Link>
      </div>
      {trips.status === 'error' && <p>De lijsten konden niet worden geladen.</p>}
      {trips.status === 'ready' && <CurrentAndArchivedTrips trips={trips.data} />}
    </Page>
  )
}

function CurrentAndArchivedTrips({ trips }: { trips: Trip[] }) {
  const current = trips.filter((trip) => !trip.settled)
  const archived = trips.filter((trip) => trip.settled)

  return (
    <>
      <TripList trips={current} emptyText="Nog geen lijsten. Maak er een met de plusknop." />
      <details className="archive">
        <summary>Archief ({archived.length})</summary>
        <TripList trips={archived} emptyText="Verrekende lijsten komen hier te staan." />
      </details>
    </>
  )
}

function TripList({ trips, emptyText }: { trips: Trip[]; emptyText: string }) {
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

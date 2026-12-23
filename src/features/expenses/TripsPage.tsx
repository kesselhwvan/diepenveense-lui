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
      {trips.status === 'ready' && (
        <LinkList
          items={trips.data.map((trip) => ({
            to: `/expenses/${trip.id}`,
            title: trip.name,
            subtitle: subtitle(trip),
          }))}
        />
      )}
    </Page>
  )
}

function subtitle(trip: Trip): string {
  const names = trip.members.map((member) => member.name).join(', ')
  return trip.settled ? `Verrekend · ${names}` : names
}

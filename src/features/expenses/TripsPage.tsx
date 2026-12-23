import { LinkList } from '../../components/LinkList'
import { Page } from '../../components/Page'
import { useLoad } from '../../components/useLoad'
import { listTrips } from '../../data/expenses'

export function TripsPage() {
  const trips = useLoad(listTrips, 'trips')

  return (
    <Page title="Cost splitting" back={{ to: '/', label: 'Services' }}>
      <h2>Trips</h2>
      {trips.status === 'error' && <p>Could not load the trips.</p>}
      {trips.status === 'ready' && (
        <LinkList
          items={trips.data.map((trip) => ({
            to: `/expenses/${trip.id}`,
            title: trip.name,
            subtitle: trip.members.map((member) => member.name).join(', '),
          }))}
        />
      )}
    </Page>
  )
}

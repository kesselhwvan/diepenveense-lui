import { LinkList } from '../../components/LinkList'
import { Page } from '../../components/Page'
import { useLoad } from '../../components/useLoad'
import { listTrips } from '../../data/expenses'

export function TripsPage() {
  const trips = useLoad(listTrips, 'trips')

  return (
    <Page title="Kosten delen" back={{ to: '/', label: 'Diensten' }}>
      <h2>Reizen</h2>
      {trips.status === 'error' && <p>De reizen konden niet worden geladen.</p>}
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

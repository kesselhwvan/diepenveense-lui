import { Link, useParams } from 'react-router'
import { Page } from '../../components/Page'
import { useLoad } from '../../components/useLoad'
import { getTrip, listExpenses } from '../../data/expenses'
import { BalanceList } from './BalanceList'
import { calculateBalances, settle } from './balances'
import { ExpenseList } from './ExpenseList'
import { PaymentList } from './PaymentList'
import { listTrail } from './trail'

export function TripPage() {
  const { tripId = '' } = useParams()
  const loaded = useLoad(() => Promise.all([getTrip(tripId), listExpenses(tripId)]), tripId)

  if (loaded.status === 'loading') return <Page title="Lijst" trail={listTrail} />
  if (loaded.status === 'error') {
    return (
      <Page title="Lijst" trail={listTrail}>
        <p>Deze lijst kon niet worden geladen.</p>
      </Page>
    )
  }

  const [trip, expenses] = loaded.data
  if (!trip) return <Page title="Lijst niet gevonden" trail={listTrail} />

  const balances = calculateBalances(trip.members.map((member) => member.id), expenses)

  return (
    <Page title={trip.name} trail={listTrail}>
      <Link className="button" to={`/expenses/${trip.id}/add`}>
        Uitgave toevoegen
      </Link>
      <h2>Saldo</h2>
      <BalanceList balances={balances} members={trip.members} />
      <h2>Wie betaalt wie</h2>
      <PaymentList payments={settle(balances)} members={trip.members} />
      <h2>Uitgaven</h2>
      <ExpenseList expenses={expenses} members={trip.members} />
    </Page>
  )
}

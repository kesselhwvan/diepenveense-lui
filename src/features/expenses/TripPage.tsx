import { Link, useParams } from 'react-router'
import { Page } from '../../components/Page'
import { useLoad } from '../../components/useLoad'
import { getTrip, listExpenses } from '../../data/expenses'
import { BalanceList } from './BalanceList'
import { calculateBalances, settle } from './balances'
import { ExpenseList } from './ExpenseList'
import { PaymentList } from './PaymentList'

export function TripPage() {
  const { tripId = '' } = useParams()
  const loaded = useLoad(() => Promise.all([getTrip(tripId), listExpenses(tripId)]), tripId)
  const back = { to: '/expenses', label: 'Reizen' }

  if (loaded.status === 'loading') return <Page title="Reis" back={back}>{null}</Page>
  if (loaded.status === 'error') {
    return <Page title="Reis" back={back}><p>Deze reis kon niet worden geladen.</p></Page>
  }

  const [trip, expenses] = loaded.data
  if (!trip) return <Page title="Reis niet gevonden" back={back}>{null}</Page>

  const balances = calculateBalances(trip.members.map((member) => member.id), expenses)

  return (
    <Page title={trip.name} back={back}>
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

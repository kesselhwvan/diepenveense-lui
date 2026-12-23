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
  const back = { to: '/expenses', label: 'Trips' }

  if (loaded.status === 'loading') return <Page title="Trip" back={back}>{null}</Page>
  if (loaded.status === 'error') {
    return <Page title="Trip" back={back}><p>Could not load this trip.</p></Page>
  }

  const [trip, expenses] = loaded.data
  if (!trip) return <Page title="Trip not found" back={back}>{null}</Page>

  const balances = calculateBalances(trip.members.map((member) => member.id), expenses)

  return (
    <Page title={trip.name} back={back}>
      <Link className="button" to={`/expenses/${trip.id}/add`}>
        Add expense
      </Link>
      <h2>Balances</h2>
      <BalanceList balances={balances} members={trip.members} />
      <h2>Who owes whom</h2>
      <PaymentList payments={settle(balances)} members={trip.members} />
      <h2>Expenses</h2>
      <ExpenseList expenses={expenses} members={trip.members} />
    </Page>
  )
}

import { Navigate, useParams } from 'react-router'
import { Page } from '../../components/Page'
import { useStore } from '../../components/useStore'
import { closedExpenses, lists } from '../../data/expenses'
import { canOpen, memberIds } from '../groups/types'
import { calculateBalances, settle } from './balances'
import { PaymentList } from './PaymentList'

/** Everyone who still has to pay someone after a list is settled. */
export function PaymentsPage() {
  const { tripId = '' } = useParams()
  const { data, isLatest } = useStore(lists)
  const trip = data?.trips.find((other) => other.id === tripId)
  const isSettled = trip?.settled && !trip.deleted && canOpen(trip, data!.currentPersonId)
  const { data: expenses, failed } = useStore(isSettled ? closedExpenses(tripId) : null)
  const title = 'Wie betaalt wie'
  const back = `/expenses/${tripId}/settlement`

  if (!isSettled && isLatest) return <Navigate to={back} replace />
  if (!isSettled || !expenses) {
    return (
      <Page title={title} back={back} loading={!failed}>
        {failed && <p>De uitgaven konden niet worden geladen.</p>}
      </Page>
    )
  }

  return (
    <Page title={title} back={back}>
      <PaymentList
        payments={settle(calculateBalances(memberIds(trip), expenses))}
        members={trip.members}
        currentPersonId={data!.currentPersonId}
      />
    </Page>
  )
}

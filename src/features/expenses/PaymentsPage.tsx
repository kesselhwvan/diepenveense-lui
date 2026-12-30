import { Navigate, useParams } from 'react-router'
import { Page } from '../../components/Page'
import { useStore } from '../../components/useStore'
import { closedExpenses, lists } from '../../data/expenses'
import { personName } from '../groups/personName'
import { canOpen, memberIds } from '../groups/types'
import { calculateBalances, settle } from './balances'
import { formatCents } from './money'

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

  const you = data!.currentPersonId
  const payments = settle(calculateBalances(memberIds(trip), expenses))
  return (
    <Page title={title} back={back}>
      {payments.length === 0 && <p>Iedereen staat quitte.</p>}
      {payments.length > 0 && (
        <ul className="list">
          {payments.map(({ fromId, toId, cents }) => {
            const from = fromId === you ? 'Jij' : personName(trip.members, fromId)
            const to = toId === you ? 'jou' : personName(trip.members, toId)
            const text = `${from} betaalt ${to}`
            return (
              <li key={`${fromId}-${toId}`} className="list-row">
                {[fromId, toId].includes(you) ? <strong>{text}</strong> : <span>{text}</span>}
                <span className="amount">{formatCents(cents)}</span>
              </li>
            )
          })}
        </ul>
      )}
    </Page>
  )
}

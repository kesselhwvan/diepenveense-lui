import { personName } from '../groups/personName'
import { isMember, memberIds } from '../groups/types'
import { calculateBalances, settle, totalsFor } from './balances'
import { formatCents } from './money'
import type { Expense, Trip } from './types'

interface SettlementSummaryProps {
  trip: Trip
  expenses: Expense[]
  currentPersonId: string
}

/** What a settled list comes down to for the current person. */
export function SettlementSummary({ trip, expenses, currentPersonId }: SettlementSummaryProps) {
  const { total, paid, share } = totalsFor(currentPersonId, expenses)
  const payments = settle(calculateBalances(memberIds(trip), expenses)).filter(
    ({ fromId, toId }) => fromId === currentPersonId || toId === currentPersonId,
  )
  const first = payments[0]
  const isOwing = paid < share
  const verb = isOwing ? 'Jij betaalt' : 'Jij ontvangt van'
  const other = first && personName(trip.members, isOwing ? first.toId : first.fromId)

  return (
    <dl className="summary">
      <Row label="Totaal uitgegeven" cents={total} />
      {isMember(trip, currentPersonId) && (
        <>
          <Row label="Door jou betaald" cents={paid} />
          <Row label="Jouw deel" cents={share} />
          {first ? (
            <Row
              // With more payments, the page "Wie betaalt wie" has the names.
              label={
                payments.length === 1
                  ? `${verb} ${other}`
                  : isOwing
                    ? 'Jij betaalt in totaal'
                    : 'Jij ontvangt in totaal'
              }
              cents={Math.abs(paid - share)}
              look={isOwing ? 'negative' : 'positive'}
            />
          ) : (
            <div className="result">
              <dt>Jij staat quitte.</dt>
            </div>
          )}
        </>
      )}
    </dl>
  )
}

function Row({ label, cents, look }: { label: string; cents: number; look?: string }) {
  return (
    <div className={look && 'result'}>
      <dt>{label}</dt>
      <dd className={look ? `amount ${look}` : 'amount'}>{formatCents(cents)}</dd>
    </div>
  )
}

import type { Payment } from './balances'
import { formatCents } from './money'
import { personName } from '../groups/personName'
import type { Person } from '../groups/types'

export function PaymentList({ payments, members }: { payments: Payment[]; members: Person[] }) {
  if (payments.length === 0) return <p>Iedereen staat quitte.</p>
  return (
    <ul className="list">
      {payments.map(({ fromId, toId, cents }) => (
        <li key={`${fromId}-${toId}`} className="list-row">
          <span>
            {personName(members, fromId)} betaalt {personName(members, toId)}
          </span>
          <span className="amount">{formatCents(cents)}</span>
        </li>
      ))}
    </ul>
  )
}

import type { Payment } from './balances'
import { formatCents } from './money'
import { personName } from './personName'
import type { Person } from './types'

export function PaymentList({ payments, members }: { payments: Payment[]; members: Person[] }) {
  if (payments.length === 0) return <p>Everyone is even.</p>
  return (
    <ul className="list">
      {payments.map(({ fromId, toId, cents }) => (
        <li key={`${fromId}-${toId}`} className="list-row">
          <span>
            {personName(members, fromId)} owes {personName(members, toId)}
          </span>
          <span className="amount">{formatCents(cents)}</span>
        </li>
      ))}
    </ul>
  )
}

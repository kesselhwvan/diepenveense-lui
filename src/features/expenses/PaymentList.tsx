import { personName } from '../groups/personName'
import type { Person } from '../groups/types'
import type { Payment } from './balances'
import { formatCents } from './money'

interface PaymentListProps {
  payments: Payment[]
  members: Person[]
  /** The payments of this person stand out. */
  currentPersonId: string
}

export function PaymentList({ payments, members, currentPersonId }: PaymentListProps) {
  if (payments.length === 0) return <p>Iedereen staat quitte.</p>
  return (
    <ul className="list">
      {payments.map(({ fromId, toId, cents }) => {
        const from = fromId === currentPersonId ? 'Jij' : personName(members, fromId)
        const to = toId === currentPersonId ? 'jou' : personName(members, toId)
        const text = `${from} betaalt ${to}`
        const isYours = fromId === currentPersonId || toId === currentPersonId
        return (
          <li key={`${fromId}-${toId}`} className="list-row">
            {isYours ? <strong>{text}</strong> : <span>{text}</span>}
            <span className="amount">{formatCents(cents)}</span>
          </li>
        )
      })}
    </ul>
  )
}

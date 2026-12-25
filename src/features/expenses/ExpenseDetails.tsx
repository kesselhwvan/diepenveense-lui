import { formatDay } from '../../components/days'
import { personName } from '../groups/personName'
import type { Person } from '../groups/types'
import { formatCents } from './money'
import { formatPercent } from './percent'
import type { Expense } from './types'

/** An expense that cannot change anymore. */
export function ExpenseDetails({ expense, members }: { expense: Expense; members: Person[] }) {
  const { cents, payerId, date, shares, inPercent } = expense
  return (
    <>
      <ul className="list">
        <li className="list-row">
          <span>Bedrag</span>
          <span className="amount">{formatCents(cents)}</span>
        </li>
        <li className="list-row">
          <span>Betaald door</span>
          <span>{personName(members, payerId)}</span>
        </li>
        <li className="list-row">
          <span>Datum</span>
          <span>{formatDay(date, { day: 'numeric', month: 'long', year: 'numeric' })}</span>
        </li>
      </ul>
      <h2>Verdeeld over</h2>
      <ul className="list">
        {shares.map((share) => (
          <li key={share.personId} className="list-row">
            <span>
              {personName(members, share.personId)}{' '}
              {inPercent ? formatPercent(share.times) : `${share.times}×`}
            </span>
            <span className="amount">{formatCents(share.cents)}</span>
          </li>
        ))}
      </ul>
    </>
  )
}

import type { Balance } from './balances'
import { formatCents } from './money'
import { personName } from './personName'
import type { Person } from './types'

export function BalanceList({ balances, members }: { balances: Balance[]; members: Person[] }) {
  return (
    <ul className="list">
      {balances.map(({ personId, cents }) => (
        <li key={personId} className="list-row">
          <span>{personName(members, personId)}</span>
          <span className={cents < 0 ? 'amount negative' : cents > 0 ? 'amount positive' : 'amount'}>
            {cents > 0 && '+'}
            {formatCents(cents)}
          </span>
        </li>
      ))}
    </ul>
  )
}

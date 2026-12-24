import type { Balance } from './balances'
import { formatBalance } from './money'
import { personName } from '../groups/personName'
import type { Person } from '../groups/types'

export function BalanceList({ balances, members }: { balances: Balance[]; members: Person[] }) {
  return (
    <ul className="list">
      {balances.map(({ personId, cents }) => (
        <li key={personId} className="list-row">
          <span>{personName(members, personId)}</span>
          <span className={cents < 0 ? 'amount negative' : cents > 0 ? 'amount positive' : 'amount'}>
            {formatBalance(cents)}
          </span>
        </li>
      ))}
    </ul>
  )
}

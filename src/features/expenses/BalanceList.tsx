import { personName } from '../groups/personName'
import type { Person } from '../groups/types'
import type { Balance } from './balances'
import { formatBalance } from './money'

interface BalanceListProps {
  balances: Balance[]
  members: Person[]
  currentPersonId: string
}

export function BalanceList({ balances, members, currentPersonId }: BalanceListProps) {
  return (
    <ul className="list compact">
      {balances.map(({ personId, cents }) => (
        <li key={personId} className="list-row">
          <span>
            {personName(members, personId)}
            {personId === currentPersonId && ' (jij)'}
          </span>
          <span className={cents < 0 ? 'amount negative' : cents > 0 ? 'amount positive' : 'amount'}>
            {formatBalance(cents)}
          </span>
        </li>
      ))}
    </ul>
  )
}

import { formatBalance, formatCents } from './money'

interface AmountsProps {
  total: number
  /** What the current person gets back, or owes if it is below zero. */
  balance: number
}

/** A total, and below it what that means for the current person. */
export function Amounts({ total, balance }: AmountsProps) {
  const look = balance > 0 ? 'positive' : balance < 0 ? 'negative' : undefined
  return (
    <span className="amount">
      {formatCents(total)}
      <small className={look}>{formatBalance(balance)}</small>
    </span>
  )
}

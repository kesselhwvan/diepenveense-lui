import type { Expense, ExpenseShare } from './types'

export interface Balance {
  personId: string
  /** Positive: gets money back. Negative: owes money. */
  cents: number
}

export interface Payment {
  fromId: string
  toId: string
  cents: number
}

/** Splits an amount equally. Leftover cents go one each to the first people. */
export function splitEqually(cents: number, personIds: string[]): ExpenseShare[] {
  if (personIds.length === 0) return []
  const base = Math.floor(cents / personIds.length)
  const leftover = cents - base * personIds.length
  return personIds.map((personId, index) => ({
    personId,
    cents: base + (index < leftover ? 1 : 0),
  }))
}

/** What each person paid minus their share. The result always adds up to zero. */
export function calculateBalances(personIds: string[], expenses: Expense[]): Balance[] {
  const totals = new Map(personIds.map((id) => [id, 0]))
  const add = (id: string, cents: number) => totals.set(id, (totals.get(id) ?? 0) + cents)

  for (const expense of expenses) {
    add(expense.payerId, expense.cents)
    for (const share of expense.shares) add(share.personId, -share.cents)
  }
  return [...totals].map(([personId, cents]) => ({ personId, cents }))
}

/** Who pays whom to settle everything: the largest debt goes to the largest credit first. */
export function settle(balances: Balance[]): Payment[] {
  const bySize = (a: Balance, b: Balance) => b.cents - a.cents
  const creditors = balances.filter((b) => b.cents > 0).map((b) => ({ ...b })).sort(bySize)
  const debtors = balances
    .filter((b) => b.cents < 0)
    .map((b) => ({ ...b, cents: -b.cents }))
    .sort(bySize)

  const payments: Payment[] = []
  let creditor = creditors.shift()
  let debtor = debtors.shift()
  while (creditor && debtor) {
    const cents = Math.min(creditor.cents, debtor.cents)
    payments.push({ fromId: debtor.personId, toId: creditor.personId, cents })
    creditor.cents -= cents
    debtor.cents -= cents
    if (creditor.cents === 0) creditor = creditors.shift()
    if (debtor.cents === 0) debtor = debtors.shift()
  }
  return payments
}

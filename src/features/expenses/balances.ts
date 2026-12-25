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

/**
 * Splits an amount by how many times each person counts. People who count zero
 * times are left out. Leftover cents go one each to the first people.
 */
export function splitByTimes(
  cents: number,
  people: { personId: string; times: number }[],
): ExpenseShare[] {
  const sharing = people.filter((person) => person.times > 0)
  const totalTimes = sharing.reduce((sum, person) => sum + person.times, 0)
  const shares = sharing.map((person) => ({
    ...person,
    cents: Math.floor((cents * person.times) / totalTimes),
  }))
  const leftover = cents - shares.reduce((sum, share) => sum + share.cents, 0)
  return shares.map((share, index) => ({
    ...share,
    cents: share.cents + (index < leftover ? 1 : 0),
  }))
}

/** Everyone who paid or shares at least one of the expenses. */
export function peopleInExpenses(expenses: Expense[]): Set<string> {
  return new Set(
    expenses.flatMap((expense) => [
      expense.payerId,
      ...expense.shares.map((share) => share.personId),
    ]),
  )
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

/** What one expense does to the balance of this person: what they paid minus their share. */
export function effectOn(personId: string, expense: Expense): number {
  const { paid, share } = totalsFor(personId, [expense])
  return paid - share
}

/** What was spent together, what this person paid of that, and what they used. */
export function totalsFor(personId: string, expenses: Expense[]) {
  let total = 0
  let paid = 0
  let share = 0
  for (const expense of expenses) {
    total += expense.cents
    if (expense.payerId === personId) paid += expense.cents
    share += expense.shares.find((other) => other.personId === personId)?.cents ?? 0
  }
  return { total, paid, share }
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

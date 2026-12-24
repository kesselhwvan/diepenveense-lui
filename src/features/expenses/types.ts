export interface Person {
  id: string
  name: string
}

/** Shown to the user as a "lijst": a holiday, a dinner or anything else. */
export interface Trip {
  id: string
  name: string
  members: Person[]
  /** Settled lists show who pays whom and cannot be changed until reopened. */
  settled: boolean
  /** In the trash ("prullenbak"). Cannot be changed until it is put back. */
  deleted: boolean
  /** Whether the current person may move this list to the trash and put it back. */
  canDelete: boolean
}

export interface ExpenseShare {
  personId: string
  /** How many times this person counts, such as 2 for two drinks. */
  times: number
  cents: number
}

export interface Expense {
  id: string
  tripId: string
  payerId: string
  /** Whole cents. The shares always add up to this amount. */
  cents: number
  description: string
  /** YYYY-MM-DD */
  date: string
  shares: ExpenseShare[]
}

export type NewExpense = Omit<Expense, 'id'>

export function isMember(trip: Trip, personId: string): boolean {
  return trip.members.some((member) => member.id === personId)
}

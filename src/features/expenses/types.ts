export interface Person {
  id: string
  name: string
}

/** Shown to the user as a "lijst": a holiday, a dinner or anything else. */
export interface Trip {
  id: string
  name: string
  members: Person[]
  /** Settled lists show who pays whom and cannot be changed until an admin reopens them. */
  settled: boolean
  /** Nobody can be added to a locked list or join it. */
  locked: boolean
  /** In the trash ("prullenbak"). Cannot be changed until it is put back. */
  deleted: boolean
  /** Whether the current person is an admin, who may see, change and delete every list. */
  canManage: boolean
  /** Who made the list. Empty if that person no longer exists. */
  createdById: string | null
}

/** For the lists that one person made. Keep in step with `max_open_trips` in the database. */
export const maxOpenTrips = 10

/** Settled lists and lists in the trash do not count towards the limit. */
export function isOpen(trip: Trip): boolean {
  return !trip.settled && !trip.deleted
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
  /** Unknown if that person no longer uses the app. */
  enteredById: string | null
  /** Whether the current person entered this expense or is an admin. */
  canEdit: boolean
  /** Whole cents. The shares always add up to this amount. */
  cents: number
  description: string
  /** YYYY-MM-DD */
  date: string
  shares: ExpenseShare[]
}

export type NewExpense = Omit<Expense, 'id' | 'enteredById' | 'canEdit'>

export function isMember(trip: Trip, personId: string): boolean {
  return trip.members.some((member) => member.id === personId)
}

/** Whether this person may see the expenses and change the list. */
export function canOpen(trip: Trip, personId: string): boolean {
  return trip.canManage || isMember(trip, personId)
}

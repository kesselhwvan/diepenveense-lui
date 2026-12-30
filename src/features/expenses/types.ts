import type { Group, Person } from '../groups/types'

/** Shown to the user as a "lijst": a holiday, a dinner or anything else. */
export interface Trip extends Group {
  /** Settled lists show who pays whom and cannot be changed until an admin reopens them. */
  settled: boolean
  /** Who has put all their expenses on it. */
  readyIds: string[]
}

/** For the lists that one person made. Keep in step with `max_open_trips` in the database. */
export const maxOpenTrips = 10

/** Settled lists and lists in the trash do not count towards the limit. */
export function isOpen(trip: Trip): boolean {
  return !trip.settled && !trip.deleted
}

/** Who adds an expense after signing off is not ready anymore. The database does the same. */
export function withoutReady(trips: Trip[], tripId: string, personId: string): Trip[] {
  return trips.map((trip) =>
    trip.id === tripId && trip.readyIds.includes(personId)
      ? { ...trip, readyIds: trip.readyIds.filter((id) => id !== personId) }
      : trip,
  )
}

/** The people who still have to sign off. */
export function notReady(trip: Trip): Person[] {
  return trip.members.filter((member) => !trip.readyIds.includes(member.id))
}

export interface ExpenseShare {
  personId: string
  /**
   * How many times this person counts, such as 2 for two drinks. If the expense is divided by
   * percentage: hundredths of a percent, such as 3334 for 33,34%.
   */
  times: number
  cents: number
}

export interface Expense {
  id: string
  tripId: string
  payerId: string
  /** Unknown if that person no longer uses the app. */
  enteredById: string | null
  /** Whole cents. The shares always add up to this amount. */
  cents: number
  description: string
  /** YYYY-MM-DD */
  date: string
  /** Whether it is divided by percentage instead of by how many times each person counts. */
  inPercent: boolean
  shares: ExpenseShare[]
  /** Goes up with every change. */
  version: number
  /** Who is changing it right now. */
  editorId: string | null
  /** Still only on this phone: without a connection, or because the server refused it. */
  waiting?: 'connection' | 'refused'
}

export type NewExpense = Omit<Expense, 'id' | 'enteredById' | 'version' | 'editorId' | 'waiting'>

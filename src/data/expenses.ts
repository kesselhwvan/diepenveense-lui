import type { Expense, NewExpense, Person, Trip } from '../features/expenses/types'

// Made-up friends. Lists and expenses are kept in memory and disappear on reload.
// Supabase calls will replace the contents of these functions later.

const alex: Person = { id: 'alex', name: 'Alex' }
const robin: Person = { id: 'robin', name: 'Robin' }
const sam: Person = { id: 'sam', name: 'Sam' }
const kim: Person = { id: 'kim', name: 'Kim' }

const people: Person[] = [alex, robin, sam, kim]

let trips: Trip[] = []
let expenses: Expense[] = []

export async function getCurrentPerson(): Promise<Person> {
  return alex
}

export async function listPeople(): Promise<Person[]> {
  return people
}

export async function listTrips(): Promise<Trip[]> {
  return trips
}

export async function getTrip(tripId: string): Promise<Trip | undefined> {
  return trips.find((trip) => trip.id === tripId)
}

export async function addTrip(name: string, members: Person[]): Promise<Trip> {
  const trip = { id: crypto.randomUUID(), name, members, settled: false }
  trips = [trip, ...trips]
  return trip
}

export async function updateTrip(tripId: string, name: string, members: Person[]): Promise<void> {
  requireOpen(tripId)
  changeTrip(tripId, { name, members })
}

/** Closes the list: its people and expenses can no longer change. */
export async function settleTrip(tripId: string): Promise<void> {
  changeTrip(tripId, { settled: true })
}

export async function reopenTrip(tripId: string): Promise<void> {
  changeTrip(tripId, { settled: false })
}

/** Newest first. */
export async function listExpenses(tripId: string): Promise<Expense[]> {
  return expenses
    .filter((expense) => expense.tripId === tripId)
    .sort((a, b) => b.date.localeCompare(a.date))
}

export async function addExpense(expense: NewExpense): Promise<void> {
  requireOpen(expense.tripId)
  expenses = [{ ...expense, id: crypto.randomUUID() }, ...expenses]
}

export async function updateExpense(expenseId: string, changed: NewExpense): Promise<void> {
  requireOpen(changed.tripId)
  expenses = expenses.map((expense) =>
    expense.id === expenseId ? { ...changed, id: expenseId } : expense,
  )
}

export async function deleteExpense(expenseId: string): Promise<void> {
  const expense = expenses.find((other) => other.id === expenseId)
  if (!expense) return
  requireOpen(expense.tripId)
  expenses = expenses.filter((other) => other.id !== expenseId)
}

function changeTrip(tripId: string, changes: Partial<Trip>) {
  trips = trips.map((trip) => (trip.id === tripId ? { ...trip, ...changes } : trip))
}

function requireOpen(tripId: string) {
  if (trips.find((trip) => trip.id === tripId)?.settled) throw new Error('This list is settled.')
}

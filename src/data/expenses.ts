import type { LogLine } from '../features/expenses/logbook'
import type { Expense, NewExpense, Person, Trip } from '../features/expenses/types'
import { getCurrentUserId } from './auth'
import { db } from './supabase'

interface ProfileRow {
  id: string
  display_name: string
}

interface TripRow {
  id: string
  name: string
  settled: boolean
  locked: boolean
  deleted: boolean
  can_delete: boolean
  created_by: string | null
  trip_members: { profiles: ProfileRow }[]
}

interface ExpenseRow {
  id: string
  trip_id: string
  payer_id: string
  created_by: string | null
  cents: number
  description: string
  expense_date: string
  expense_shares: { user_id: string; times: number; cents: number }[]
}

const tripColumns =
  'id, name, settled, locked, deleted, can_delete, created_by, trip_members (profiles (id, display_name))'
const expenseColumns =
  'id, trip_id, payer_id, created_by, cents, description, expense_date, expense_shares (user_id, times, cents)'

export async function getCurrentPersonId(): Promise<string> {
  return getCurrentUserId()
}

export async function listPeople(): Promise<Person[]> {
  const { data } = await db
    .from('profiles')
    .select('id, display_name')
    .overrideTypes<ProfileRow[], { merge: false }>()
    .throwOnError()
  return data.map(toPerson).sort(byName)
}

/** Every list, newest first, including lists the current person is not on. */
export async function listTrips(): Promise<Trip[]> {
  const { data } = await db
    .from('trips')
    .select(tripColumns)
    .order('created_at', { ascending: false })
    .overrideTypes<TripRow[], { merge: false }>()
    .throwOnError()
  return data.map(toTrip)
}

export async function getTrip(tripId: string): Promise<Trip | undefined> {
  const { data } = await db
    .from('trips')
    .select(tripColumns)
    .eq('id', tripId)
    .overrideTypes<TripRow[], { merge: false }>()
    .throwOnError()
  return data.map(toTrip)[0]
}

/** Whether a change failed because the person who made the list has too many open ones. */
export function isTooManyTrips(error: unknown): boolean {
  return (error as { code?: string } | null)?.code === 'DL001'
}

/** Returns the new list's id. Unless they are an admin, the current person is always on it. */
export async function addTrip(name: string, memberIds: string[]): Promise<string> {
  const { data } = await db
    .rpc('create_trip', { p_name: name, p_member_ids: memberIds })
    .throwOnError()
  return data
}

/** Puts the current person on the list. */
export async function joinTrip(tripId: string): Promise<void> {
  await db.rpc('join_trip', { p_trip_id: tripId }).throwOnError()
}

export async function updateTrip(
  tripId: string,
  name: string,
  addIds: string[],
  removeIds: string[],
): Promise<void> {
  await db
    .rpc('update_trip', {
      p_trip_id: tripId,
      p_name: name,
      p_add_ids: addIds,
      p_remove_ids: removeIds,
    })
    .throwOnError()
}

/** Nobody can be added to a locked list or join it. */
export async function setTripLocked(tripId: string, locked: boolean): Promise<void> {
  await db.rpc('set_trip_locked', { p_trip_id: tripId, p_locked: locked }).throwOnError()
}

/** Closes the list: its people and expenses can no longer change. */
export async function settleTrip(tripId: string): Promise<void> {
  await db.rpc('set_trip_settled', { p_trip_id: tripId, p_settled: true }).throwOnError()
}

/** Only an admin can do this. */
export async function reopenTrip(tripId: string): Promise<void> {
  await db.rpc('set_trip_settled', { p_trip_id: tripId, p_settled: false }).throwOnError()
}

/** Moves the list to the trash. Its people and expenses are kept. */
export async function deleteTrip(tripId: string): Promise<void> {
  await db.rpc('set_trip_deleted', { p_trip_id: tripId, p_deleted: true }).throwOnError()
}

export async function restoreTrip(tripId: string): Promise<void> {
  await db.rpc('set_trip_deleted', { p_trip_id: tripId, p_deleted: false }).throwOnError()
}

/** Deletes lists that are in the trash for good, with their expenses. */
export async function eraseTrips(tripIds: string[]): Promise<void> {
  await db.rpc('erase_trips', { p_trip_ids: tripIds }).throwOnError()
}

/** Newest first. Empty if the current person may not see them. */
export async function listExpenses(tripId: string): Promise<Expense[]> {
  const { data } = await db
    .from('expenses')
    .select(expenseColumns)
    .eq('trip_id', tripId)
    .order('expense_date', { ascending: false })
    .order('created_at', { ascending: false })
    .overrideTypes<ExpenseRow[], { merge: false }>()
    .throwOnError()
  return data.map(toExpense)
}

export async function addExpense(expense: NewExpense): Promise<void> {
  await saveExpense(null, expense)
}

export async function updateExpense(expenseId: string, changed: NewExpense): Promise<void> {
  await saveExpense(expenseId, changed)
}

export async function deleteExpense(expenseId: string): Promise<void> {
  await db.rpc('delete_expense', { p_expense_id: expenseId }).throwOnError()
}

async function saveExpense(expenseId: string | null, expense: NewExpense): Promise<void> {
  await db
    .rpc('save_expense', {
      p_expense_id: expenseId,
      p_trip_id: expense.tripId,
      p_payer_id: expense.payerId,
      p_cents: expense.cents,
      p_description: expense.description,
      p_expense_date: expense.date,
      p_shares: expense.shares.map((share) => ({
        user_id: share.personId,
        times: share.times,
        cents: share.cents,
      })),
    })
    .throwOnError()
}

interface LogRow {
  expense_id: string | null
  at: string
  user_id: string | null
  kind: string
  value: unknown
}

// The server never sends more rows than this at once.
const logPageSize = 1000

/** Every saved change to a list, oldest first. */
export async function listLog(tripId: string): Promise<LogLine[]> {
  const lines: LogLine[] = []
  while (true) {
    const { data } = await db
      .from('trip_log')
      .select('expense_id, at, user_id, kind, value')
      .eq('trip_id', tripId)
      .order('id')
      .range(lines.length, lines.length + logPageSize - 1)
      .overrideTypes<LogRow[], { merge: false }>()
      .throwOnError()
    lines.push(
      ...data.map((row) => ({
        expenseId: row.expense_id,
        at: row.at,
        personId: row.user_id,
        kind: row.kind,
        value: row.value,
      })),
    )
    if (data.length < logPageSize) return lines
  }
}

function toPerson(row: ProfileRow): Person {
  return { id: row.id, name: row.display_name }
}

function toTrip(row: TripRow): Trip {
  return {
    id: row.id,
    name: row.name,
    settled: row.settled,
    locked: row.locked,
    deleted: row.deleted,
    canManage: row.can_delete,
    createdById: row.created_by,
    members: row.trip_members.map((member) => toPerson(member.profiles)).sort(byName),
  }
}

function toExpense(row: ExpenseRow): Expense {
  return {
    id: row.id,
    tripId: row.trip_id,
    payerId: row.payer_id,
    enteredById: row.created_by,
    cents: row.cents,
    description: row.description,
    date: row.expense_date,
    shares: row.expense_shares.map((share) => ({
      personId: share.user_id,
      times: share.times,
      cents: share.cents,
    })),
  }
}

function byName(a: Person, b: Person): number {
  return a.name.localeCompare(b.name, 'nl')
}

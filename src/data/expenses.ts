import type { LogLine } from '../features/expenses/logbook'
import type { Expense, NewExpense, Trip } from '../features/expenses/types'
import type { Person } from '../features/groups/types'
import { changedPeople, loadPeople, type People } from './people'
import { createStore, type Store } from './store'
import { call, db, readAll } from './supabase'

interface TripRow {
  id: string
  name: string
  settled: boolean
  locked: boolean
  deleted: boolean
  created_by: string | null
  trip_members: { user_id: string; ready: boolean }[]
}

interface ExpenseRow {
  id: string
  trip_id: string
  payer_id: string
  created_by: string | null
  cents: number
  description: string
  expense_date: string
  in_percent: boolean
  version: number
  expense_shares: { user_id: string; times: number; cents: number }[]
  expense_editors: { user_id: string } | null
}

interface LogRow {
  expense_id: string | null
  at: string
  user_id: string | null
  kind: string
  value: unknown
}

export interface Lists extends People {
  /** Every list, newest first, including lists the current person is not on. */
  trips: Trip[]
  /** Newest first. Only of open lists; `closedExpenses` has the others. */
  expenses: Expense[]
}

const expenseColumns =
  'id, trip_id, payer_id, created_by, cents, description, expense_date, in_percent, version, expense_shares (user_id, times, cents), expense_editors (user_id)'

export const lists = createStore<Lists>('lists', async () => {
  const [people, trips, expenses] = await Promise.all([
    loadPeople(),
    readAll<TripRow>((from, to) =>
      db
        .from('trips')
        .select('id, name, settled, locked, deleted, created_by, trip_members (user_id, ready)')
        .order('created_at', { ascending: false })
        .order('id')
        .range(from, to),
    ),
    readAll<ExpenseRow>((from, to) =>
      db
        .from('expenses')
        .select(`${expenseColumns}, trips!inner()`)
        .eq('trips.settled', false)
        .eq('trips.deleted', false)
        .gt('expense_editors.until', 'now')
        .order('expense_date', { ascending: false })
        .order('created_at', { ascending: false })
        .order('id')
        .range(from, to),
    ),
  ])
  return {
    ...people,
    trips: trips.map((row) => toTrip(row, people)),
    expenses: expenses.map((row) => toExpense(row, people.people)),
  }
})

const closed = new Map<string, Store<Expense[]>>()

/** The expenses of one settled or deleted list, which are only loaded when needed. */
export function closedExpenses(tripId: string): Store<Expense[]> {
  let store = closed.get(tripId)
  if (!store) {
    store = createStore<Expense[]>(null, () => readClosedExpenses([tripId]))
    closed.set(tripId, store)
  }
  return store
}

/** Loads the expenses of closed lists ahead in one go, so these also open at once. */
export async function preloadClosedExpenses(tripIds: string[]): Promise<void> {
  const missing = tripIds.filter((id) => closedExpenses(id).read().data === undefined)
  if (missing.length === 0) return
  try {
    const expenses = await readClosedExpenses(missing)
    for (const id of missing) {
      closedExpenses(id).set(expenses.filter((expense) => expense.tripId === id))
    }
  } catch {
    // The page of the list tries again and tells what went wrong.
  }
}

async function readClosedExpenses(tripIds: string[]): Promise<Expense[]> {
  const people = lists.read().data?.people ?? (await loadPeople()).people
  const rows = await readAll<ExpenseRow>((from, to) =>
    db
      .from('expenses')
      .select(expenseColumns)
      .in('trip_id', tripIds)
      .order('expense_date', { ascending: false })
      .order('created_at', { ascending: false })
      .order('id')
      .range(from, to),
  )
  return rows.map((row) => toExpense(row, people))
}

/** Whether a change failed because the person who made the list has too many open ones. */
export function isTooManyTrips(error: unknown): boolean {
  return (error as { code?: string } | null)?.code === 'DL001'
}

/** Whether a change failed because someone else changed or deleted the same expense first. */
export function isChangedByOther(error: unknown): boolean {
  return ['DL002', 'P0002'].includes((error as { code?: string } | null)?.code ?? '')
}

/** Returns the new list's id. Unless they are an admin, the current person is always on it. */
export function addTrip(name: string, memberIds: string[], locked: boolean): Promise<string> {
  return lists.change(() =>
    call('create_trip', { p_name: name, p_member_ids: memberIds, p_locked: locked }),
  )
}

/** Puts the current person on the list. */
export function joinTrip(tripId: string): Promise<void> {
  return lists.change(() => call('join_trip', { p_trip_id: tripId }))
}

/** Without a name, the list keeps the one it has. */
export function updateTrip(
  tripId: string,
  name: string | null,
  chosenIds: string[],
  idsBefore: string[],
): Promise<void> {
  return lists.change(() =>
    call('update_trip', { p_trip_id: tripId, p_name: name, ...changedPeople(chosenIds, idsBefore) }),
  )
}

/** Nobody can be added to a locked list or join it. */
export function setTripLocked(tripId: string, locked: boolean): Promise<void> {
  return lists.changeAtOnce(
    () => call('set_trip_locked', { p_trip_id: tripId, p_locked: locked }),
    (data) => withTrip(data, tripId, { locked }),
  )
}

/** Whether the current person has put all their expenses on the list. */
export function setReady(tripId: string, ready: boolean): Promise<void> {
  return lists.changeAtOnce(
    () => call('set_ready', { p_trip_id: tripId, p_ready: ready }),
    (data) => {
      const you = data.currentPersonId
      const others = data.trips.find((trip) => trip.id === tripId)?.readyIds.filter((id) => id !== you) ?? []
      return withTrip(data, tripId, { readyIds: ready ? [...others, you].sort() : others })
    },
  )
}

/** Closes the list: its people and expenses can no longer change. */
export function settleTrip(tripId: string): Promise<void> {
  return lists.change(
    () => call('set_trip_settled', { p_trip_id: tripId, p_settled: true }),
    (data) => {
      closedExpenses(tripId).set(data.expenses.filter((expense) => expense.tripId === tripId))
      return withTrip(data, tripId, { settled: true })
    },
  )
}

/** Only an admin can do this. */
export function reopenTrip(tripId: string): Promise<void> {
  return lists.change(() => call('set_trip_settled', { p_trip_id: tripId, p_settled: false }))
}

/** Moves the list to the trash. Admins only, or who made it while it has no expenses. */
export function deleteTrip(tripId: string): Promise<void> {
  return lists.change(
    () => call('set_trip_deleted', { p_trip_id: tripId, p_deleted: true }),
    (data) => withTrip(data, tripId, { deleted: true }),
  )
}

export function restoreTrip(tripId: string): Promise<void> {
  return lists.change(() => call('set_trip_deleted', { p_trip_id: tripId, p_deleted: false }))
}

/** Deletes lists that are in the trash for good, with their expenses. */
export function eraseTrips(tripIds: string[]): Promise<void> {
  return lists.change(
    () => call('erase_trips', { p_trip_ids: tripIds }),
    (data) => ({ ...data, trips: data.trips.filter((trip) => !tripIds.includes(trip.id)) }),
  )
}

/**
 * Adds an expense, or changes the one with this id. The list shows it at once. If saving fails,
 * such as because it no longer has this version, the list goes back to how it was.
 */
export function saveExpense(expense: NewExpense, expenseId?: string, version = 0): Promise<void> {
  return lists.changeAtOnce(
    () =>
      call('save_expense', {
        p_expense_id: expenseId ?? null,
        p_trip_id: expense.tripId,
        p_payer_id: expense.payerId,
        p_cents: expense.cents,
        p_description: expense.description,
        p_expense_date: expense.date,
        p_in_percent: expense.inPercent,
        p_version: expenseId ? version : null,
        p_shares: expense.shares.map((share) => ({
          user_id: share.personId,
          times: share.times,
          cents: share.cents,
        })),
      }),
    (data) => ({
      ...data,
      expenses: [
        {
          ...expense,
          // A new one gets its real id with the latest data.
          id: expenseId ?? `new-${Date.now()}`,
          enteredById:
            data.expenses.find((old) => old.id === expenseId)?.enteredById ?? data.currentPersonId,
          version: version + 1,
          editorId: null,
        },
        ...data.expenses.filter((old) => old.id !== expenseId),
      ].sort((a, b) => b.date.localeCompare(a.date)),
    }),
  )
}

/** Starts or goes on with changing an expense. Returns who has it, which can be someone else. */
export function startEdit(expenseId: string): Promise<string> {
  return call<string>('start_edit', { p_expense_id: expenseId })
}

export function stopEdit(expenseId: string): Promise<void> {
  return call('stop_edit', { p_expense_id: expenseId })
}

/** Gone from the list at once. If that fails, it comes back. */
export function deleteExpense(expenseId: string): Promise<void> {
  return lists.changeAtOnce(
    () => call('delete_expense', { p_expense_id: expenseId }),
    (data) => ({ ...data, expenses: data.expenses.filter((other) => other.id !== expenseId) }),
  )
}

/** Every saved change to a list, oldest first. */
export async function listLog(tripId: string): Promise<LogLine[]> {
  const rows = await readAll<LogRow>((from, to) =>
    db
      .from('trip_log')
      .select('expense_id, at, user_id, kind, value')
      .eq('trip_id', tripId)
      .order('id')
      .range(from, to),
  )
  return rows.map((row) => ({
    expenseId: row.expense_id,
    at: row.at,
    personId: row.user_id,
    kind: row.kind,
    value: row.value,
  }))
}

function withTrip(data: Lists, tripId: string, changed: Partial<Trip>): Lists {
  return {
    ...data,
    trips: data.trips.map((trip) => (trip.id === tripId ? { ...trip, ...changed } : trip)),
  }
}

function toTrip(row: TripRow, { people, isAdmin }: People): Trip {
  const memberIds = new Set(row.trip_members.map((member) => member.user_id))
  return {
    id: row.id,
    name: row.name,
    settled: row.settled,
    locked: row.locked,
    deleted: row.deleted,
    canManage: isAdmin,
    createdById: row.created_by,
    members: people.filter((person) => memberIds.has(person.id)),
    readyIds: row.trip_members
      .filter((member) => member.ready)
      .map((member) => member.user_id)
      .sort(),
  }
}

function toExpense(row: ExpenseRow, people: Person[]): Expense {
  const position = (id: string) => people.findIndex((person) => person.id === id)
  return {
    id: row.id,
    tripId: row.trip_id,
    payerId: row.payer_id,
    enteredById: row.created_by,
    cents: row.cents,
    description: row.description,
    date: row.expense_date,
    inPercent: row.in_percent,
    version: row.version,
    editorId: row.expense_editors?.user_id ?? null,
    shares: row.expense_shares
      .map((share) => ({ personId: share.user_id, times: share.times, cents: share.cents }))
      .sort((a, b) => position(a.personId) - position(b.personId)),
  }
}

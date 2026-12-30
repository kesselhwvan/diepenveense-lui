/**
 * Saves expenses. A new one is first kept on the phone and then sent, so adding
 * also works without a connection. It stays on the phone until the server has it.
 */
import { withoutReady, type NewExpense } from '../features/expenses/types'
import { recall, remember } from '../storage'
import { getCurrentUserId } from './auth'
import { lists, type Lists } from './expenses'
import { isOffline, subscribeOffline } from './store'
import { call } from './supabase'

/** Why the server refused an expense. */
export type Problem = 'closed' | 'notOnList' | 'someoneLeft' | 'changed' | 'unknown'

/** Can stay on a phone for a long time: later versions of the app have to read this too. */
export interface WaitingExpense {
  /** The expense gets this id on the server too, which then never adds it twice. */
  id: string
  /** Who added it. Someone else can log in on the same phone. */
  personId: string
  expense: NewExpense
  /** Changed after it was first kept. An earlier version can have reached the server. */
  isEdited: boolean
  problem?: Problem
}

const storageKey = 'waiting-expenses'
const tryAgainAfter = 30 * 1000

let waiting = recall<WaitingExpense[]>(storageKey) ?? []
const listeners = new Set<() => void>()
// Not tried yet. These show as saved at once, the others only when they are.
const freshIds = new Set<string>()
// Deleted while they were being sent.
const deletedIds = new Set<string>()
let sending: Promise<void> | undefined

export function getWaiting(): WaitingExpense[] {
  return waiting
}

export function subscribeWaiting(onChange: () => void): () => void {
  listeners.add(onChange)
  return () => listeners.delete(onChange)
}

/** Whether logging out would lose expenses. */
export function hasWaiting(): boolean {
  const personId = lists.read().data?.currentPersonId
  return waiting.some((item) => item.personId === personId)
}

/** For when someone logs out. */
export function forgetWaiting() {
  const personId = lists.read().data?.currentPersonId
  setWaiting(waiting.filter((item) => item.personId !== personId))
}

function show(items: WaitingExpense[]) {
  waiting = items
  listeners.forEach((listener) => listener())
}

function setWaiting(items: WaitingExpense[]) {
  remember(storageKey, items.length > 0 ? items : undefined)
  show(items)
}

const without = (id: string) => waiting.filter((item) => item.id !== id)

/**
 * Adds an expense, or changes the one with this id. The list shows it at once. A new one waits for
 * a connection if needed. A change fails without one, or if the expense no longer has this version.
 */
export async function saveExpense(expense: NewExpense, expenseId?: string, version = 0) {
  const isWaiting = waiting.some((item) => item.id === expenseId)
  if (expenseId && !isWaiting) {
    return lists.changeAtOnce(
      () => send(expense, expenseId, version),
      (data) => withExpense(data, expense, expenseId, version + 1),
    )
  }

  const item: WaitingExpense = {
    id: expenseId ?? crypto.randomUUID(),
    personId: lists.read().data!.currentPersonId,
    expense,
    isEdited: isWaiting,
  }
  setWaiting([...without(item.id), item])
  if (isOffline() && !recall<WaitingExpense[]>(storageKey)?.some((kept) => kept.id === item.id)) {
    show(without(item.id))
    throw new Error('The phone cannot keep it.')
  }
  if (!isOffline()) freshIds.add(item.id)
  void sendWaiting()
}

/** Gone from the list at once. If that fails, it comes back. */
export async function deleteExpense(expenseId: string): Promise<void> {
  if (waiting.some((item) => item.id === expenseId)) {
    if (sending) deletedIds.add(expenseId)
    return setWaiting(without(expenseId))
  }
  return lists.changeAtOnce(
    () => call('delete_expense', { p_expense_id: expenseId }),
    (data) => ({ ...data, expenses: data.expenses.filter((other) => other.id !== expenseId) }),
  )
}

/** Whether a change failed because someone else changed or deleted the same expense first. */
export function isChangedByOther(error: unknown): boolean {
  return ['DL002', 'P0002'].includes(codeOf(error))
}

/** Sends what is waiting now, and as soon as there is a connection again. Returns a stop function. */
export function startSending(): () => void {
  const sendIfPossible = () => {
    if (waiting.length > 0 && document.visibilityState === 'visible') void sendWaiting()
  }
  // Another window of the app keeps its expenses in the same place.
  const readAgain = (event: StorageEvent) => {
    if (event.key === storageKey) show(recall<WaitingExpense[]>(storageKey) ?? [])
  }
  sendIfPossible()
  const stopOffline = subscribeOffline(sendIfPossible)
  const timer = window.setInterval(() => {
    // What the server refused has to wait for more than a connection.
    if (waiting.some((item) => !item.problem)) sendIfPossible()
  }, tryAgainAfter)
  document.addEventListener('visibilitychange', sendIfPossible)
  window.addEventListener('storage', readAgain)
  return () => {
    stopOffline()
    window.clearInterval(timer)
    document.removeEventListener('visibilitychange', sendIfPossible)
    window.removeEventListener('storage', readAgain)
  }
}

function sendWaiting(): Promise<void> {
  return (sending ??= sendAll().finally(() => {
    sending = undefined
    deletedIds.clear()
  }))
}

async function sendAll() {
  const tried = new Set<WaitingExpense>()
  while (navigator.onLine !== false) {
    // Also finds one that was added or changed in the meantime.
    const item = waiting.find((other) => !tried.has(other))
    if (!item) return
    tried.add(item)
    const { id, expense } = item
    try {
      if ((await getCurrentUserId()) !== item.personId) continue
      const change = freshIds.delete(id) ? lists.changeAtOnce : lists.change
      await change(
        async () => {
          await send(expense, id, 0)
          // The server keeps what it already had.
          if (item.isEdited) await send(expense, id, 1)
        },
        (data) => withExpense(data, expense, id, 1),
      )
    } catch (error) {
      const problem = problemOf(error)
      // No connection: later again.
      if (!problem) return
      const refused = { ...item, problem }
      tried.add(refused)
      if (item.problem !== problem) {
        setWaiting(waiting.map((other) => (other === item ? refused : other)))
      }
      continue
    }
    if (waiting.includes(item)) setWaiting(without(id))
    else if (deletedIds.has(id)) await deleteExpense(id).catch(() => {})
  }
}

function send(expense: NewExpense, id: string, version: number): Promise<void> {
  return call('save_expense', {
    p_expense_id: id,
    p_trip_id: expense.tripId,
    p_payer_id: expense.payerId,
    p_cents: expense.cents,
    p_description: expense.description,
    p_expense_date: expense.date,
    p_in_percent: expense.inPercent,
    p_version: version,
    p_shares: expense.shares.map((share) => ({
      user_id: share.personId,
      times: share.times,
      cents: share.cents,
    })),
  })
}

function withExpense(data: Lists, expense: NewExpense, id: string, version: number): Lists {
  const old = data.expenses.find((other) => other.id === id)
  const enteredById = old ? old.enteredById : data.currentPersonId
  return {
    ...data,
    trips: old ? data.trips : withoutReady(data.trips, expense.tripId, data.currentPersonId),
    expenses: [
      { ...expense, id, enteredById, version, editorId: null },
      ...data.expenses.filter((other) => other !== old),
    ].sort((a, b) => b.date.localeCompare(a.date)),
  }
}

function codeOf(error: unknown): string {
  return (error as { code?: string } | null)?.code ?? ''
}

/** Nothing if trying again can help, such as without a connection. */
export function problemOf(error: unknown): Problem | undefined {
  const code = codeOf(error)
  if (code === 'P0001') return 'closed'
  if (code === '42501') return 'notOnList'
  if (code === '23503') return 'someoneLeft'
  if (isChangedByOther(error)) return 'changed'
  // Another window of the app sent it at the same moment.
  if (code === '23505') return undefined
  return /^2[23]/.test(code) ? 'unknown' : undefined
}

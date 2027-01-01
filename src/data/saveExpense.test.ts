import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { NewExpense } from '../features/expenses/types'
import type { Lists } from './expenses'
import type { Store } from './store'

const server = vi.hoisted(() => ({ call: vi.fn(), userId: 'a' }))
vi.mock('./supabase', () => ({ call: server.call }))
vi.mock('./auth', () => ({ getCurrentUserId: async () => server.userId }))
vi.mock('./expenses', async () => {
  const { createStore } = await import('./store')
  const lists: Store<Lists> = createStore<Lists>(null, async () => lists.read().data!)
  return { lists }
})

const beer: NewExpense = {
  tripId: 't',
  payerId: 'a',
  cents: 500,
  description: 'Bier',
  date: '2027-01-09',
  inPercent: false,
  shares: [{ personId: 'a', times: 1, cents: 500 }],
}
const noConnection = new Error('Failed to fetch')
const refusal = (code: string) => Object.assign(new Error(code), { code })
const settle = () => new Promise((resolve) => setTimeout(resolve, 5))

let phone: Map<string, string>
let connection: { onLine: boolean }
let everyHalfMinute: () => void

/** Starts the app, with what the phone still has. */
async function open() {
  vi.resetModules()
  const app = await import('./saveExpense')
  const { lists } = await import('./expenses')
  lists.set({ trips: [], expenses: [], people: [], currentPersonId: 'a', isAdmin: false })
  const stop = app.startSending()
  await settle()
  return { ...app, stop, lists, shown: () => lists.read().data!.expenses.map((e) => e.description) }
}

const sent = () => server.call.mock.calls.map(([name, p]) => `${name} ${p.p_version ?? ''}`.trim())

beforeEach(() => {
  phone = new Map()
  connection = { onLine: true }
  server.userId = 'a'
  server.call.mockReset().mockResolvedValue(undefined)
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => phone.get(key) ?? null,
    setItem: (key: string, value: string) => void phone.set(key, value),
    removeItem: (key: string) => void phone.delete(key),
  })
  vi.stubGlobal('navigator', connection)
  const events = new EventTarget()
  vi.stubGlobal('document', Object.assign(new EventTarget(), { visibilityState: 'visible' }))
  vi.stubGlobal('window', Object.assign(events, { setInterval: (action: () => void) => (everyHalfMinute = action), clearInterval: () => {} }))
})
afterEach(() => vi.unstubAllGlobals())

it('sends a new expense at once if there is a connection', async () => {
  const app = await open()
  await app.saveExpense(beer)
  await settle()
  expect(sent()).toEqual(['save_expense 0'])
  expect(app.shown()).toEqual(['Bier'])
  expect(app.getWaiting()).toEqual([])
  expect(phone.size).toBe(0)
})

it('takes back signing off for a new expense, not for a change', async () => {
  const app = await open()
  const trip = { id: 't', readyIds: ['a', 'b'] } as unknown as Lists['trips'][number]
  const ready = () => app.lists.read().data!.trips[0]!.readyIds
  app.lists.set({ ...app.lists.read().data!, trips: [trip] })
  await app.saveExpense(beer)
  await settle()
  expect(ready()).toEqual(['b'])
  const { id } = app.lists.read().data!.expenses[0]!
  app.lists.set({ ...app.lists.read().data!, trips: [trip] })
  await app.saveExpense({ ...beer, cents: 700 }, id, 1)
  expect(ready()).toEqual(['a', 'b'])
})

it('keeps it without a connection, also after closing the app, and sends it later', async () => {
  connection.onLine = false
  await (await open()).saveExpense(beer)
  await settle()
  expect(sent()).toEqual([])

  const app = await open()
  expect(app.getWaiting()).toMatchObject([{ personId: 'a', expense: beer, isEdited: false }])
  const { id } = app.getWaiting()[0]!
  connection.onLine = true
  window.dispatchEvent(new Event('online'))
  await settle()
  expect(server.call.mock.calls[0]![1]).toMatchObject({ p_expense_id: id, p_version: 0, p_cents: 500 })
  expect(app.getWaiting()).toEqual([])
})

it('tries again with the same id if the answer does not come', async () => {
  const app = await open()
  server.call.mockRejectedValueOnce(noConnection)
  await app.saveExpense(beer)
  await settle()
  expect(app.getWaiting()).toHaveLength(1)
  document.dispatchEvent(new Event('visibilitychange'))
  await settle()
  const [first, second] = server.call.mock.calls.map(([, p]) => p.p_expense_id)
  expect(second).toBe(first)
  expect(app.getWaiting()).toEqual([])
})

it('keeps what the server refuses, and goes on with the others', async () => {
  connection.onLine = false
  const app = await open()
  await app.saveExpense(beer)
  await app.saveExpense({ ...beer, description: 'Wijn' })
  server.call.mockRejectedValueOnce(refusal('P0001'))
  connection.onLine = true
  window.dispatchEvent(new Event('online'))
  await settle()
  expect(app.getWaiting()).toMatchObject([{ expense: beer, problem: 'closed' }])
  expect(app.shown()).toEqual(['Wijn'])
})

it('changes one that waits, also if an earlier version did reach the server', async () => {
  connection.onLine = false
  const app = await open()
  await app.saveExpense(beer)
  const { id } = app.getWaiting()[0]!
  await app.saveExpense({ ...beer, cents: 700 }, id, 1)
  expect(app.getWaiting()).toMatchObject([{ id, expense: { cents: 700 }, isEdited: true }])
  connection.onLine = true
  window.dispatchEvent(new Event('online'))
  await settle()
  expect(sent()).toEqual(['save_expense 0', 'save_expense 1'])
})

it('deletes one that waits without asking the server', async () => {
  connection.onLine = false
  const app = await open()
  await app.saveExpense(beer)
  await app.deleteExpense(app.getWaiting()[0]!.id)
  expect(app.getWaiting()).toEqual([])
  expect(sent()).toEqual([])
})

it('also deletes one on the server that was just being sent', async () => {
  const app = await open()
  let answer = () => {}
  server.call.mockReturnValueOnce(new Promise<void>((resolve) => (answer = resolve)))
  await app.saveExpense(beer)
  await settle()
  await app.deleteExpense(app.getWaiting()[0]!.id)
  answer()
  await settle()
  expect(sent()).toEqual(['save_expense 0', 'delete_expense'])
})

it('sends a change that was made while it was being sent', async () => {
  const app = await open()
  let answer = () => {}
  server.call.mockReturnValueOnce(new Promise<void>((resolve) => (answer = resolve)))
  await app.saveExpense(beer)
  await settle()
  await app.saveExpense({ ...beer, cents: 700 }, app.getWaiting()[0]!.id, 1)
  answer()
  await settle()
  expect(sent()).toEqual(['save_expense 0', 'save_expense 0', 'save_expense 1'])
  expect(app.getWaiting()).toEqual([])
})

it('does not send what someone else added on this phone', async () => {
  connection.onLine = false
  const app = await open()
  await app.saveExpense(beer)
  app.stop()
  server.userId = 'b'
  connection.onLine = true
  const later = await open()
  expect(sent()).toEqual([])
  expect(later.getWaiting()).toHaveLength(1)
})

it('says so if the phone cannot keep it', async () => {
  connection.onLine = false
  vi.stubGlobal('localStorage', undefined)
  const app = await open()
  await expect(app.saveExpense(beer)).rejects.toThrow()
  expect(app.getWaiting()).toEqual([])
})

it('a change to an expense on the server does not wait', async () => {
  const app = await open()
  server.call.mockRejectedValue(noConnection)
  await expect(app.saveExpense(beer, 'x', 3)).rejects.toThrow()
  expect(sent()).toEqual(['save_expense 3'])
  expect(app.getWaiting()).toEqual([])
})

it('knows which failures are not about the connection', async () => {
  const { problemOf } = await open()
  expect(['P0001', '42501', '23503', 'DL002', '23514', '23505', 'PGRST301', '57014'].map((code) => problemOf(refusal(code)))).toEqual(
    ['closed', 'notOnList', 'someoneLeft', 'changed', 'unknown', undefined, undefined, undefined],
  )
  expect(problemOf(noConnection)).toBeUndefined()
})

it('changes or deletes only that expense in the list', async () => {
  const app = await open()
  await app.saveExpense(beer)
  await app.saveExpense({ ...beer, description: 'Wijn' })
  await settle()
  const id = app.lists.read().data!.expenses.find((expense) => expense.description === 'Bier')!.id
  await app.saveExpense({ ...beer, description: 'Bier 0,0' }, id, 1)
  expect(app.shown().sort()).toEqual(['Bier 0,0', 'Wijn'])
  expect(app.lists.read().data!.expenses.find((expense) => expense.id === id)!.version).toBe(2)
  await app.deleteExpense(id)
  expect(app.shown()).toEqual(['Wijn'])
})

it('knows what logging out would lose, and forgets only that', async () => {
  connection.onLine = false
  const app = await open()
  expect(app.hasWaiting()).toBe(false)
  await app.saveExpense(beer)
  app.lists.set({ ...app.lists.read().data!, currentPersonId: 'b' })
  expect(app.hasWaiting()).toBe(false)
  await app.saveExpense({ ...beer, description: 'Van een ander' })
  expect(app.hasWaiting()).toBe(true)
  app.forgetWaiting()
  expect(app.getWaiting()).toMatchObject([{ personId: 'a' }])
})

it('hears what another window of the app keeps', async () => {
  const app = await open()
  phone.set('waiting-expenses', JSON.stringify([{ id: 'x', personId: 'a', expense: beer, isEdited: false }]))
  window.dispatchEvent(Object.assign(new Event('storage'), { key: 'something else' }))
  expect(app.getWaiting()).toEqual([])
  window.dispatchEvent(Object.assign(new Event('storage'), { key: 'waiting-expenses' }))
  expect(app.getWaiting()).toMatchObject([{ id: 'x' }])
})

it('tries again by itself, but not for only what the server refused', async () => {
  const app = await open()
  server.call.mockRejectedValue(refusal('23514'))
  await app.saveExpense(beer)
  await settle()
  const tries = server.call.mock.calls.length
  everyHalfMinute()
  await settle()
  expect(server.call).toHaveBeenCalledTimes(tries)

  server.call.mockRejectedValue(noConnection)
  await app.saveExpense({ ...beer, description: 'Wijn' })
  await settle()
  server.call.mockResolvedValue(undefined)
  everyHalfMinute()
  await settle()
  expect(app.getWaiting().map(({ expense }) => expense.description)).not.toContain('Wijn')
})

import { afterEach, expect, it, vi } from 'vitest'
import type { Poll, PollAnswer, PollDate } from '../features/dates/types'
import type { Expense, ExpenseShare, Trip } from '../features/expenses/types'
import type { Person } from '../features/groups/types'
import type { Access, People, PersonAccess } from './people'
import { clearStores, createStore, isOffline, refreshOnReturn, renewStores, setLive } from './store'

/** A server whose answers the test gives one by one. */
function slowServer() {
  const waiting: ((value: string | Error) => void)[] = []
  const ask = () =>
    new Promise<string>((resolve, reject) =>
      waiting.push((value) => (value instanceof Error ? reject(value) : resolve(value))),
    )
  const answer = async (value: string | Error) => {
    await vi.waitFor(() => expect(waiting.length).toBeGreaterThan(0))
    waiting.shift()!(value)
    await new Promise((resolve) => setTimeout(resolve))
  }
  return { ask, answer, waiting }
}

afterEach(() => vi.unstubAllGlobals())

/** What the phone keeps after the app is closed. */
function fakePhone(kept: Record<string, string> = {}) {
  const storage = Object.create({
    getItem: (key: string) => (Object.hasOwn(storage, key) ? storage[key] : null),
    setItem: (key: string, value: string) => void (storage[key] = value),
    removeItem: (key: string) => void delete storage[key],
  })
  Object.assign(storage, kept)
  vi.stubGlobal('localStorage', storage)
  return storage as Record<string, string>
}

it('shows what the phone remembers before asking the server', async () => {
  const phone = fakePhone({ other: 'x', 'data:1:lists': '"too old"', 'data:1:polls': '"of another store"' })
  const store = createStore('lists', async () => 'latest')
  expect(store.read()).toEqual({ data: undefined, failed: false, isLatest: false })
  await store.refresh()
  // The old format is gone, the rest stays.
  expect(Object.values(phone).sort()).toEqual(['"latest"', '"of another store"', 'x'])

  const reopened = createStore('lists', async () => 'later')
  expect(reopened.read()).toEqual({ data: 'latest', failed: false, isLatest: false })
})

it('removes it from the phone after logging out', async () => {
  const phone = fakePhone()
  const store = createStore('lists', async () => 'latest')
  await store.refresh()
  expect(Object.keys(phone)).toHaveLength(1)
  clearStores()
  expect(Object.keys(phone)).toHaveLength(0)
  expect(store.read()).toEqual({ data: undefined, failed: false, isLatest: false })
  expect(isOffline()).toBe(false)
})

it.each([
  ['succeeds', 'done'],
  ['fails', new Error()],
])('stays empty if a change that was on its way %s after logging out', async (_, outcome) => {
  const phone = fakePhone()
  const { ask, answer } = slowServer()
  const load = vi.fn(async () => 'latest')
  const store = createStore('lists', load)
  await store.refresh()
  const changing = store.changeAtOnce(async () => void (await ask()), () => 'changed').catch(() => {})
  const waiting = store.change(ask, () => 'changed too').catch(() => {})
  clearStores()
  await answer(outcome)
  await answer(outcome)
  await Promise.all([changing, waiting])
  expect(load).toHaveBeenCalledTimes(1)
  expect(store.read().data).toBeUndefined()
  expect(Object.keys(phone)).toHaveLength(0)
})

it('works if the phone cannot remember anything', async () => {
  vi.stubGlobal('localStorage', undefined)
  const store = createStore('lists', async () => 'latest')
  await store.refresh()
  expect(store.read().data).toBe('latest')
})

it('gets the latest data for the open page when someone returns to the app', async () => {
  const page = Object.assign(new EventTarget(), { visibilityState: 'hidden' })
  vi.stubGlobal('document', page)
  vi.stubGlobal('window', new EventTarget())
  refreshOnReturn()
  const load = vi.fn(async () => 'latest')
  const stop = createStore(null, load).subscribe(() => {})
  page.dispatchEvent(new Event('visibilitychange'))
  expect(load).toHaveBeenCalledTimes(0)
  page.visibilityState = 'visible'
  page.dispatchEvent(new Event('visibilitychange'))
  expect(load).toHaveBeenCalledTimes(1)
  stop()
})

it('is offline when the phone says so', () => {
  vi.stubGlobal('navigator', { onLine: false })
  expect(isOffline()).toBe(true)
  vi.stubGlobal('navigator', { onLine: true })
  expect(isOffline()).toBe(false)
})

it('shows the old data while the latest is on its way', async () => {
  const server = slowServer()
  const store = createStore(null, server.ask)
  void store.refresh()
  await server.answer('old')
  expect(store.read()).toEqual({ data: 'old', failed: false, isLatest: true })
  void store.refresh()
  expect(store.read()).toEqual({ data: 'old', failed: false, isLatest: false })
  await server.answer('new')
  expect(store.read()).toEqual({ data: 'new', failed: false, isLatest: true })
})

it('asks the server only once at a time', async () => {
  const server = slowServer()
  const store = createStore(null, server.ask)
  void store.refresh()
  void store.refresh()
  expect(server.waiting.length).toBe(1)
})

it('keeps the old data when the server cannot be reached', async () => {
  const server = slowServer()
  const store = createStore(null, server.ask)
  void store.refresh()
  await server.answer(new Error())
  expect(store.read().failed).toBe(true)
  store.set('old')
  void store.refresh()
  await server.answer(new Error())
  expect(store.read()).toEqual({ data: 'old', failed: false, isLatest: true })
  expect(isOffline()).toBe(true)
  void store.refresh()
  await server.answer('new')
  expect(isOffline()).toBe(false)
})

it('does not use an answer from before a change', async () => {
  const server = slowServer()
  const store = createStore(null, server.ask)
  store.set('old')
  void store.refresh()
  await store.change(async () => {}, () => 'changed')
  await server.answer('from before the change')
  expect(store.read().data).toBe('changed')
  await server.answer('latest')
  expect(store.read()).toEqual({ data: 'latest', failed: false, isLatest: true })
})

it('asks again if something changed while an answer was on its way', async () => {
  const server = slowServer()
  const store = createStore(null, server.ask)
  const stop = store.subscribe(() => {})
  void store.refresh()
  renewStores()
  await server.answer('from before the change')
  expect(store.read().data).toBeUndefined()
  await server.answer('latest')
  expect(store.read().data).toBe('latest')
  stop()
  renewStores()
  expect(server.waiting.length).toBe(0)
})

it('asks again when a page opens, unless live updates keep it right', async () => {
  const load = vi.fn(async () => 'latest')
  const store = createStore(null, load)
  await store.refreshIfNeeded()
  await store.refreshIfNeeded()
  expect(load).toHaveBeenCalledTimes(2)

  setLive(true)
  await store.refreshIfNeeded()
  expect(load).toHaveBeenCalledTimes(2)
  // Something changed while no page showed this.
  renewStores()
  expect(load).toHaveBeenCalledTimes(2)
  await store.refreshIfNeeded()
  expect(load).toHaveBeenCalledTimes(3)

  // Neither after your own change to something else.
  await createStore(null, async () => 'other').change(async () => {})
  await store.refreshIfNeeded()
  expect(load).toHaveBeenCalledTimes(4)

  // Not for longer than half a minute, in case a signal got lost.
  vi.useFakeTimers({ now: Date.now() + 31_000 })
  await store.refreshIfNeeded()
  vi.useRealTimers()
  expect(load).toHaveBeenCalledTimes(5)
  setLive(false)
  await store.refreshIfNeeded()
  expect(load).toHaveBeenCalledTimes(6)
})

it('waits for the latest data if it cannot show the change itself', async () => {
  const store = createStore(null, async () => 'latest')
  store.set('old')
  expect(await store.change(async () => 'result')).toBe('result')
  expect(store.read().data).toBe('latest')
})

it('undoes a change that could not be saved', async () => {
  const server = slowServer()
  const store = createStore(null, server.ask)
  store.set('old')
  const change = store.changeAtOnce(
    async () => {
      throw new Error()
    },
    () => 'changed',
  )
  expect(store.read().data).toBe('changed')
  await expect(change).rejects.toThrow()
  expect(store.read().data).toBe('old')
})

it('saves changes one by one, in order', async () => {
  const store = createStore(null, async () => 'latest')
  const server = slowServer()
  const order: string[] = []
  const save = (name: string) => async () => {
    order.push(`start ${name}`)
    await server.ask()
    order.push(`end ${name}`)
  }
  const both = Promise.all([store.change(save('a')), store.change(save('b'))])
  await server.answer('')
  await server.answer('')
  await both
  expect(order).toEqual(['start a', 'end a', 'start b', 'end b'])
})

it('forgets everything after logging out, also an answer that comes later', async () => {
  const server = slowServer()
  const store = createStore(null, server.ask)
  store.set('of the first person')
  void store.refresh()
  clearStores()
  expect(store.read().data).toBeUndefined()
  void store.refresh()
  await server.answer('of the first person')
  expect(store.read().data).toBeUndefined()
  await server.answer('of the second person')
  expect(store.read().data).toBe('of the second person')
})

// The phone keeps data between versions of the app. If this test fails, the data
// got another shape: change it here and raise `dataFormat` in store.ts.
it('still stores data in the format that the last version can read', () => {
  const person: Record<keyof Person, true> = { id: true, name: true }
  const people: Record<keyof People, true> = { people: true, currentPersonId: true, isAdmin: true }
  const trip: Record<keyof Trip, true> = {
    id: true,
    name: true,
    members: true,
    settled: true,
    readyIds: true,
    locked: true,
    deleted: true,
    canManage: true,
    createdById: true,
  }
  const expense: Record<keyof Omit<Expense, 'waiting'>, true> = {
    id: true,
    tripId: true,
    payerId: true,
    enteredById: true,
    cents: true,
    description: true,
    date: true,
    inPercent: true,
    shares: true,
    version: true,
    editorId: true,
  }
  const share: Record<keyof ExpenseShare, true> = { personId: true, times: true, cents: true }
  const poll: Record<keyof Poll, true> = {
    id: true,
    name: true,
    members: true,
    locked: true,
    deleted: true,
    canManage: true,
    createdById: true,
    dates: true,
  }
  const date: Record<keyof PollDate, true> = {
    day: true,
    days: true,
    picked: true,
    answers: true,
  }
  const answer: Record<keyof PollAnswer, true> = {
    personId: true,
    name: true,
    answer: true,
    reason: true,
  }
  const access: Record<keyof Access, true> = {
    people: true,
    you: true,
    isReallyAdmin: true,
    enabled: true,
  }
  const personAccess: Record<keyof PersonAccess, true> = {
    id: true,
    name: true,
    rights: true,
    isOwner: true,
  }
  expect([access, personAccess, person, people, trip, expense, share, poll, date, answer].map(Object.keys).join(' ')).toBe(
    'people,you,isReallyAdmin,enabled id,name,rights,isOwner id,name people,currentPersonId,isAdmin id,name,members,settled,readyIds,locked,deleted,canManage,createdById id,tripId,payerId,enteredById,cents,description,date,inPercent,shares,version,editorId personId,times,cents id,name,members,locked,deleted,canManage,createdById,dates day,days,picked,answers personId,name,answer,reason',
  )
})

import { expect, it, vi } from 'vitest'
import { clearStores, createStore, isOffline } from './store'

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

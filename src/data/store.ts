/**
 * Keeps the data of the app ready, so pages show at once. A store shows what it
 * has, gets the latest from the server in the background, and tells the pages
 * when something changed. With a name, it also remembers the data on the phone
 * until logging out, so the app opens with the lists already there.
 */
export interface StoreState<T> {
  data?: T
  /** The server could not be reached and there is nothing to show. */
  failed: boolean
  /** False while newer data may be on its way. */
  isLatest: boolean
}

export interface Store<T> {
  read: () => StoreState<T>
  subscribe: (onChange: () => void) => () => void
  /** Gets the latest data. Never fails: the state tells how it went. */
  refresh: () => Promise<void>
  /** The same, unless live updates have kept the data up to date. */
  refreshIfNeeded: () => Promise<void>
  set: (data: T) => void
  /**
   * Saves a change. With `apply`, the change shows as soon as it is saved;
   * without, this waits for the latest data. Changes are saved one by one.
   */
  change: <R>(save: () => Promise<R>, apply?: (data: T, result: R) => T) => Promise<R>
  /** Like `change`, but shows the change at once, and undoes it if saving fails. */
  changeAtOnce: (save: () => Promise<void>, apply: (data: T) => T) => Promise<void>
}

// Raise this when the data gets another shape, so the app does not use old data
// that it cannot read. A test in store.test.ts notices when that is needed.
const dataFormat = 10
const prefix = `data:${dataFormat}:`
const clearers = new Set<() => void>()
const refreshers = new Map<() => void, number>()
const renewers = new Set<() => void>()
// Whether live updates arrive, so what is loaded stays right by itself.
let isLive = false
// Just in case a signal gets lost.
const trustedFor = 30 * 1000

let offline = false
const offlineListeners = new Set<() => void>()

export function createStore<T>(name: string | null, load: () => Promise<T>): Store<T> {
  const listeners = new Set<() => void>()
  // The data as text, to see quickly whether an answer is any different.
  let text = remembered(name)
  let state: StoreState<T> = { data: parse<T>(text), failed: false, isLatest: false }
  let busy: Promise<void> | undefined
  let queue: Promise<unknown> = Promise.resolve()
  // Goes up with every change, so an answer from before a change is not used.
  let version = 0
  let saving = 0
  // Goes up when someone logs out. What was still on its way must then not come back.
  let session = 0
  // When the data was right. Zero if something changed since.
  let rightAt = 0

  function update(changed: Partial<StoreState<T>>) {
    state = { ...state, ...changed }
    listeners.forEach((listener) => listener())
  }

  function set(data: T) {
    const newText = JSON.stringify(data)
    if (newText === text) return
    text = newText
    update({ data })
    remember(name, text)
  }

  async function run() {
    const startedIn = session
    if (state.isLatest) update({ isLatest: false })
    while (true) {
      const startedAt = version
      try {
        const data = await load()
        if (startedIn !== session) return
        setOffline(false)
        if (startedAt !== version) continue
        // A change that is still being saved asks for the latest data itself.
        if (saving > 0) return
        set(data)
        rightAt = Date.now()
        update({ failed: false, isLatest: true })
      } catch {
        if (startedIn !== session) return
        if (startedAt !== version) continue
        setOffline(true)
        update({ failed: state.data === undefined, isLatest: true })
      }
      return
    }
  }

  function refresh(): Promise<void> {
    if (busy) return busy
    const running = run().finally(() => {
      if (busy === running) busy = undefined
    })
    return (busy = running)
  }

  async function save<R>(action: () => Promise<R>): Promise<R> {
    version++
    rightAt = 0
    saving++
    const turn = queue.then(action)
    queue = turn.catch(() => {})
    try {
      return await turn
    } finally {
      version++
      saving--
      // The change can also matter to what other stores have.
      renewers.forEach((other) => other !== renew && other())
    }
  }

  function renew() {
    // An answer that is still on its way can be from before the change.
    version++
    rightAt = 0
    if (refreshers.has(refresh)) void refresh()
  }
  renewers.add(renew)

  clearers.add(() => {
    session++
    rightAt = 0
    busy = undefined
    text = undefined
    update({ data: undefined, failed: false, isLatest: false })
    remember(name, undefined)
  })

  return {
    read: () => state,
    subscribe(onChange) {
      listeners.add(onChange)
      refreshers.set(refresh, (refreshers.get(refresh) ?? 0) + 1)
      return () => {
        listeners.delete(onChange)
        const others = refreshers.get(refresh)! - 1
        if (others > 0) refreshers.set(refresh, others)
        else refreshers.delete(refresh)
      }
    },
    refresh,
    async refreshIfNeeded() {
      if (!isLive || Date.now() - rightAt > trustedFor) await refresh()
    },
    set,
    async change(action, apply) {
      const startedIn = session
      const result = await save(action)
      if (startedIn !== session) return result
      if (apply && state.data !== undefined) {
        set(apply(state.data, result))
        void refresh()
      } else {
        await refresh()
      }
      return result
    },
    async changeAtOnce(action, apply) {
      const startedIn = session
      const before = state.data
      if (before !== undefined) set(apply(before))
      try {
        await save(action)
      } catch (error) {
        if (before !== undefined && startedIn === session) set(before)
        throw error
      } finally {
        if (startedIn === session) void refresh()
      }
    },
  }
}

/** Forgets everything, for when someone logs out. */
export function clearStores() {
  clearers.forEach((clear) => clear())
  setOffline(false)
}

/** Whether the last attempt to reach the server failed, or the phone says it has no connection. */
export function isOffline(): boolean {
  return offline || navigator.onLine === false
}

export function subscribeOffline(onChange: () => void): () => void {
  offlineListeners.add(onChange)
  window.addEventListener('online', onChange)
  window.addEventListener('offline', onChange)
  return () => {
    offlineListeners.delete(onChange)
    window.removeEventListener('online', onChange)
    window.removeEventListener('offline', onChange)
  }
}

function setOffline(value: boolean) {
  if (offline === value) return
  offline = value
  offlineListeners.forEach((listener) => listener())
}

/** Something changed just now. The open page gets the latest data, the others when they open. */
export function renewStores() {
  renewers.forEach((renew) => renew())
}

/** Whether changes by others come in by themselves from now on. */
export function setLive(value: boolean) {
  isLive = value
}

/** Brings the open page up to date when someone returns to the app. */
export function refreshOnReturn() {
  const refreshAll = () => {
    if (document.visibilityState === 'visible') refreshers.forEach((_, refresh) => refresh())
  }
  document.addEventListener('visibilitychange', refreshAll)
  window.addEventListener('online', refreshAll)
}

function remembered(name: string | null): string | undefined {
  if (name === null) return undefined
  try {
    return localStorage.getItem(prefix + name) ?? undefined
  } catch {
    return undefined
  }
}

function parse<T>(text: string | undefined): T | undefined {
  try {
    return text === undefined ? undefined : JSON.parse(text)
  } catch {
    return undefined
  }
}

function remember(name: string | null, text: string | undefined) {
  if (name === null) return
  try {
    // Also removes what older versions of the app stored.
    for (const key of Object.keys(localStorage)) {
      if (key.startsWith('data:') && key.endsWith(`:${name}`)) localStorage.removeItem(key)
    }
    if (text !== undefined) localStorage.setItem(prefix + name, text)
  } catch {
    // Storage can be full or blocked. The app still works without it.
  }
}

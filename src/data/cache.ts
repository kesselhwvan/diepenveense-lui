/**
 * Remembers what pages have loaded, so a page that is opened again shows at once
 * while it loads the latest data. Only in memory: nothing stays on the phone.
 */
const cache = new Map<string, unknown>()
const preloads = new Map<string, Promise<unknown>>()
// Goes up when the cache is cleared, so a slow answer from before is not kept.
let generation = 0

export function clearCache() {
  generation++
  cache.clear()
  preloads.clear()
}

export function readCache<T>(key: string): T | undefined {
  return cache.get(key) as T | undefined
}

/** Loads the latest data, or joins a preload that is still busy. */
export async function loadIntoCache<T>(key: string, load: () => Promise<T>): Promise<T> {
  const startedIn = generation
  const busy = preloads.get(key) as Promise<T> | undefined
  const data = await (busy ?? load())
  if (startedIn === generation) cache.set(key, data)
  return data
}

/** Loads data for a page that will probably be opened next. */
export function preload<T>(key: string, load: () => Promise<T>) {
  if (preloads.has(key)) return
  const busy = loadIntoCache(key, load)
  preloads.set(key, busy)
  const done = () => {
    if (preloads.get(key) === busy) preloads.delete(key)
  }
  // The page itself tries again and shows the error.
  busy.then(done, done)
}

import { loadIntoCache, readCache } from '../data/cache'
import { useLoad } from './useLoad'

/**
 * Like useLoad, but first shows what was loaded before, if anything, until the
 * latest data is there. Not for forms that copy the data when they open: these
 * would keep the old data. `key` must be unique in the app.
 */
export function useCachedLoad<T>(load: () => Promise<T>, key: string, version = 0) {
  const state = useLoad(() => loadIntoCache(key, load), key, version)
  const cached = readCache<T>(key)
  if (state.status === 'loading' && cached !== undefined) {
    return { status: 'ready' as const, data: cached }
  }
  return state
}

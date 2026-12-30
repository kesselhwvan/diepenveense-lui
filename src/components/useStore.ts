import { useEffect, useSyncExternalStore } from 'react'
import type { Store, StoreState } from '../data/store'

const nothing: StoreState<never> = { failed: false, isLatest: true }
const noStore = { subscribe: () => () => {}, read: () => nothing }

/** Shows what the store has and gets the latest data when the page opens. */
export function useStore<T>(store: Store<T> | null): StoreState<T> {
  const { subscribe, read } = store ?? noStore
  const state = useSyncExternalStore<StoreState<T>>(subscribe, read)
  useEffect(() => void store?.refreshIfNeeded(), [store])
  return state
}

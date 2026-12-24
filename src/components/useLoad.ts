import { useEffect, useState } from 'react'

type LoadState<T> = { status: 'loading' } | { status: 'error' } | { status: 'ready'; data: T }

/**
 * Runs a data layer call and keeps track of its progress. A new `key` means other
 * data, so it starts over with loading. A new `version` loads the same data again
 * and shows the old data until the new data is there, so the page does not flash.
 */
export function useLoad<T>(load: () => Promise<T>, key: string, version = 0): LoadState<T> {
  const [loaded, setLoaded] = useState<{ key: string; state: LoadState<T> }>()

  useEffect(() => {
    let current = true
    load().then(
      (data) => current && setLoaded({ key, state: { status: 'ready', data } }),
      () => current && setLoaded({ key, state: { status: 'error' } }),
    )
    return () => {
      current = false
    }
    // `load` is a new function on every render; `key` and `version` say when to load again.
  }, [key, version])

  return loaded?.key === key ? loaded.state : { status: 'loading' }
}

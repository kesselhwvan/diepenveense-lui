import { useEffect, useState } from 'react'

type LoadState<T> = { status: 'loading' } | { status: 'error' } | { status: 'ready'; data: T }

/** Runs a data layer call when `key` changes and keeps track of its progress. */
export function useLoad<T>(load: () => Promise<T>, key: string): LoadState<T> {
  const [state, setState] = useState<LoadState<T>>({ status: 'loading' })

  useEffect(() => {
    let current = true
    setState({ status: 'loading' })
    load().then(
      (data) => current && setState({ status: 'ready', data }),
      () => current && setState({ status: 'error' }),
    )
    return () => {
      current = false
    }
    // `load` is a new function on every render; `key` says when to load again.
  }, [key])

  return state
}

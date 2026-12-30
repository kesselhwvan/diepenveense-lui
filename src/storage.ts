/**
 * Remembers something on the phone: until it is removed, or with
 * `sessionStorage` until the app closes. Storage can be full or blocked, and
 * the app then works without it.
 */
type Kind = 'localStorage' | 'sessionStorage'

export function recall<T>(key: string, kind: Kind = 'localStorage'): T | undefined {
  try {
    return JSON.parse(globalThis[kind].getItem(key) ?? 'null') ?? undefined
  } catch {
    return undefined
  }
}

/** Without a value, forgets it. */
export function remember(key: string, value?: unknown, kind: Kind = 'localStorage') {
  try {
    if (value === undefined) globalThis[kind].removeItem(key)
    else globalThis[kind].setItem(key, JSON.stringify(value))
  } catch {
    // See above.
  }
}

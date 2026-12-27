/**
 * Lets an admin use the app as a regular user on this device, to see what the
 * others see. The database gets a header with every request and then ignores the
 * admin rights, but the person stays an admin. See `private.as_member`.
 */
const storageKey = 'as-member'

let asMember = remembered()
const listeners = new Set<() => void>()

export function isAsMember(): boolean {
  return asMember
}

export function subscribeAsMember(onChange: () => void): () => void {
  listeners.add(onChange)
  return () => listeners.delete(onChange)
}

/** Only changes the setting. Use `switchAsMember` in auth.ts, which also clears the data. */
export function setAsMember(value: boolean) {
  if (asMember === value) return
  asMember = value
  try {
    if (value) localStorage.setItem(storageKey, '1')
    else localStorage.removeItem(storageKey)
  } catch {
    // Then it lasts until the app starts again.
  }
  listeners.forEach((listener) => listener())
}

function remembered(): boolean {
  try {
    return localStorage.getItem(storageKey) === '1'
  } catch {
    return false
  }
}

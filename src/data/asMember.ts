/**
 * Lets an admin use the app as a regular user on this device, to see what the
 * others see. The database gets a header with every request and then ignores the
 * admin rights, but the person stays an admin. See `private.as_member`.
 */
import { recall, remember } from '../storage'

const storageKey = 'as-member'

let asMember = recall(storageKey) !== undefined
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
  remember(storageKey, value || undefined)
  listeners.forEach((listener) => listener())
}

// Remembers for ten minutes who asked for a code. A phone can close the app
// while the user looks up the code in their email.
import { recall, remember } from '../storage'

const key = 'login-pending-email'
const validFor = 10 * 60 * 1000

export function savePendingEmail(email: string) {
  remember(key, { email, until: Date.now() + validFor })
}

export function readPendingEmail(): string | null {
  const saved = recall<{ email: string; until: number }>(key)
  return saved && saved.until > Date.now() ? saved.email : null
}

export function clearPendingEmail() {
  remember(key)
}

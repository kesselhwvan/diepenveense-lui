// Remembers for ten minutes who asked for a code. A phone can close the app
// while the user looks up the code in their email.
const key = 'login-pending-email'
const validFor = 10 * 60 * 1000

export function savePendingEmail(email: string) {
  try {
    localStorage.setItem(key, JSON.stringify({ email, until: Date.now() + validFor }))
  } catch {
    // Without storage the user asks for a new code.
  }
}

export function readPendingEmail(): string | null {
  try {
    const saved = JSON.parse(localStorage.getItem(key) ?? 'null')
    return saved && saved.until > Date.now() ? saved.email : null
  } catch {
    return null
  }
}

export function clearPendingEmail() {
  try {
    localStorage.removeItem(key)
  } catch {
    // Nothing was stored.
  }
}

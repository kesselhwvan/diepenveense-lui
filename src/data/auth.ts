import { isAuthRetryableFetchError } from '@supabase/auth-js'
import { clearSnapshots } from '../snapshot'
import { setAsMember } from './asMember'
import { forgetPhone } from './push'
import { clearStores } from './store'
import { auth, getStoredEmail, hasStoredLogin } from './supabase'

/**
 * Emails a login code if the address is known. Never tells whether it is, so
 * it fails only when the server cannot be reached.
 */
export async function requestCode(email: string): Promise<void> {
  const { error } = await auth.signInWithOtp({
    email,
    options: { shouldCreateUser: false },
  })
  if (isAuthRetryableFetchError(error)) throw error
}

/** Logs in. Returns false if the code is wrong or has expired. */
export async function verifyCode(email: string, code: string): Promise<boolean> {
  const { error } = await auth.verifyOtp({ email, token: code, type: 'email' })
  if (isAuthRetryableFetchError(error)) throw error
  return !error
}

/** Logs out on this device only. */
export async function logOut(): Promise<void> {
  // Not without end: logging out must always work.
  await Promise.race([
    forgetPhone().catch(() => {}),
    new Promise((resolve) => window.setTimeout(resolve, 3000)),
  ])
  await auth.signOut({ scope: 'local' })
}

/** Starts or stops using the app as a regular user. What was loaded can differ, so that goes. */
export function switchAsMember(value: boolean) {
  clearStores()
  clearSnapshots()
  setAsMember(value)
}

export { getStoredEmail, hasStoredLogin }

/** Reports now, and after every change, whether someone is logged in. Returns a stop function. */
export function watchLogin(onChange: (loggedIn: boolean) => void): () => void {
  const { data } = auth.onAuthStateChange((event, session) => {
    // Without a connection an old login cannot be renewed yet, but it is kept.
    const waiting = event === 'INITIAL_SESSION' && hasStoredLogin()
    const loggedIn = session !== null || waiting
    if (!loggedIn) {
      clearStores()
      clearSnapshots()
      setAsMember(false)
    }
    onChange(loggedIn)
  })
  return () => data.subscription.unsubscribe()
}

export async function getCurrentUserId(): Promise<string> {
  const { data } = await auth.getSession()
  if (!data.session) throw new Error('Not logged in.')
  return data.session.user.id
}

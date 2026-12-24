import { isAuthRetryableFetchError } from '@supabase/auth-js'
import { clearCache } from './cache'
import { auth, db, hasStoredLogin } from './supabase'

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
  await auth.signOut({ scope: 'local' })
}

export { hasStoredLogin }

/** Reports now, and after every change, whether someone is logged in. Returns a stop function. */
export function watchLogin(onChange: (loggedIn: boolean) => void): () => void {
  const { data } = auth.onAuthStateChange((event, session) => {
    // Without a connection an old login cannot be renewed yet, but it is kept.
    const waiting = event === 'INITIAL_SESSION' && hasStoredLogin()
    const loggedIn = session !== null || waiting
    if (!loggedIn) clearCache()
    onChange(loggedIn)
  })
  return () => data.subscription.unsubscribe()
}

export async function getCurrentUserId(): Promise<string> {
  const { data } = await auth.getSession()
  if (!data.session) throw new Error('Not logged in.')
  return data.session.user.id
}

/** Admins can change everything. The database checks this again for every change. */
export async function isCurrentUserAdmin(): Promise<boolean> {
  const { data } = await db
    .from('profiles')
    .select('is_admin')
    .eq('id', await getCurrentUserId())
    .overrideTypes<{ is_admin: boolean }[], { merge: false }>()
    .throwOnError()
  return data[0]?.is_admin ?? false
}

export async function getCurrentProfile(): Promise<{ name: string; isAdmin: boolean }> {
  const { data } = await db
    .from('profiles')
    .select('display_name, is_admin')
    .eq('id', await getCurrentUserId())
    .single()
    .overrideTypes<{ display_name: string; is_admin: boolean }, { merge: false }>()
    .throwOnError()
  return { name: data.display_name, isAdmin: data.is_admin }
}

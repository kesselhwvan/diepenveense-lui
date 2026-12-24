import { isAuthRetryableFetchError } from '@supabase/supabase-js'
import { supabase } from './supabase'

/**
 * Emails a login code if the address is known. Never tells whether it is, so
 * it fails only when the server cannot be reached.
 */
export async function requestCode(email: string): Promise<void> {
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: { shouldCreateUser: false },
  })
  if (isAuthRetryableFetchError(error)) throw error
}

/** Logs in. Returns false if the code is wrong or has expired. */
export async function verifyCode(email: string, code: string): Promise<boolean> {
  const { error } = await supabase.auth.verifyOtp({ email, token: code, type: 'email' })
  if (isAuthRetryableFetchError(error)) throw error
  return !error
}

/** Logs out on this device only. */
export async function logOut(): Promise<void> {
  await supabase.auth.signOut({ scope: 'local' })
}

/** Reports now, and after every change, whether someone is logged in. Returns a stop function. */
export function watchLogin(onChange: (loggedIn: boolean) => void): () => void {
  const { data } = supabase.auth.onAuthStateChange((_event, session) => onChange(session !== null))
  return () => data.subscription.unsubscribe()
}

export async function getCurrentUserId(): Promise<string> {
  const { data } = await supabase.auth.getSession()
  if (!data.session) throw new Error('Not logged in.')
  return data.session.user.id
}

/** Admins can change everything. The database checks this again for every change. */
export async function isCurrentUserAdmin(): Promise<boolean> {
  const { data } = await supabase
    .from('profiles')
    .select('is_admin')
    .eq('id', await getCurrentUserId())
    .overrideTypes<{ is_admin: boolean }[], { merge: false }>()
    .throwOnError()
  return data[0]?.is_admin ?? false
}

export async function getCurrentProfile(): Promise<{ name: string; isAdmin: boolean }> {
  const { data } = await supabase
    .from('profiles')
    .select('display_name, is_admin')
    .eq('id', await getCurrentUserId())
    .single()
    .overrideTypes<{ display_name: string; is_admin: boolean }, { merge: false }>()
    .throwOnError()
  return { name: data.display_name, isAdmin: data.is_admin }
}

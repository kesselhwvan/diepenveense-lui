import { useEffect, useState } from 'react'
import { hasStoredLogin, watchLogin } from '../data/auth'

/**
 * Starts with what this device remembers, so the app shows at once. Renewing a
 * login takes a moment; if that is refused, the login page follows.
 */
export function useLogin(): boolean {
  const [loggedIn, setLoggedIn] = useState(hasStoredLogin)
  useEffect(() => watchLogin(setLoggedIn), [])
  return loggedIn
}

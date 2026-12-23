import { useEffect, useState } from 'react'
import { watchLogin } from '../data/auth'

export type LoginState = 'checking' | 'loggedIn' | 'loggedOut'

export function useLogin(): LoginState {
  const [state, setState] = useState<LoginState>('checking')
  useEffect(() => watchLogin((loggedIn) => setState(loggedIn ? 'loggedIn' : 'loggedOut')), [])
  return state
}

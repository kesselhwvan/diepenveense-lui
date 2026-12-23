import { useState, type FormEvent } from 'react'
import { verifyCode } from '../data/auth'

interface CodeFormProps {
  email: string
  onLoggedIn: () => void
  onStartOver: () => void
}

export function CodeForm({ email, onLoggedIn, onStartOver }: CodeFormProps) {
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  const [checking, setChecking] = useState(false)

  async function check(event: FormEvent) {
    event.preventDefault()
    if (code.length !== 6) return setError('Vul de zes cijfers uit de e-mail in.')

    setChecking(true)
    try {
      if (await verifyCode(email, code)) return onLoggedIn()
      setError('Deze code klopt niet of is verlopen.')
    } catch {
      setError('Er is geen verbinding. Probeer het opnieuw.')
    }
    setChecking(false)
  }

  return (
    <form className="form" onSubmit={check} noValidate>
      <p>
        Als {email} bekend is, krijg je een e-mail met een code. De code is 10 minuten geldig. Geen
        e-mail? Kijk bij je spam, of wacht een minuut en vraag een nieuwe code aan.
      </p>
      <label>
        Code
        <input
          className="large-input"
          inputMode="numeric"
          autoComplete="one-time-code"
          autoFocus
          value={code}
          onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))}
        />
      </label>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <button className="button" type="submit" disabled={checking}>
        Inloggen
      </button>
      <button className="button secondary" type="button" onClick={onStartOver}>
        Nieuwe code of ander e-mailadres
      </button>
    </form>
  )
}

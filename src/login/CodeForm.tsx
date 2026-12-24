import { useState, type FormEvent } from 'react'
import { requestCode, verifyCode } from '../data/auth'

// Supabase sends at most one code a minute to the same person.
const waitBeforeNewCode = 60 * 1000
const firstNotice = 'Als het e-mailadres bekend is, krijg je een e-mail met een code.'

interface CodeFormProps {
  email: string
  onLoggedIn: () => void
  onNewCode: () => void
  onStartOver: () => void
}

export function CodeForm({ email, onLoggedIn, onNewCode, onStartOver }: CodeFormProps) {
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState(firstNotice)
  const [busy, setBusy] = useState(false)
  const [sentAt, setSentAt] = useState(Date.now)

  async function check(event: FormEvent) {
    event.preventDefault()
    if (code.length !== 6) return setError('Vul de zes cijfers uit de e-mail in.')

    setBusy(true)
    try {
      if (await verifyCode(email, code)) return onLoggedIn()
      setError('Deze code klopt niet of is verlopen.')
    } catch {
      setError('Er is geen verbinding. Probeer het opnieuw.')
    }
    setBusy(false)
  }

  async function sendNewCode() {
    setError('')
    if (Date.now() < sentAt + waitBeforeNewCode) {
      return setError('Wacht een minuut voordat je een nieuwe code vraagt.')
    }

    setBusy(true)
    try {
      await requestCode(email)
      setSentAt(Date.now())
      setCode('')
      setNotice('Nieuwe code aangevraagd. Gebruik de code uit de nieuwste e-mail.')
      onNewCode()
    } catch {
      setError('Er is geen verbinding. Probeer het opnieuw.')
    }
    setBusy(false)
  }

  return (
    <form className="form" onSubmit={check} noValidate>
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
      <button className="button" type="submit" disabled={busy}>
        Inloggen
      </button>
      <p>
        {error ? (
          <span key="error" className="error" role="alert">
            {error}
          </span>
        ) : (
          <span key="notice" role="status">
            {notice}
          </span>
        )}{' '}
        <button className="inline-link" type="button" onClick={sendNewCode} disabled={busy}>
          Nieuwe code
        </button>{' '}
        of{' '}
        <button className="inline-link" type="button" onClick={onStartOver}>
          e-mail
        </button>
        .
      </p>
    </form>
  )
}

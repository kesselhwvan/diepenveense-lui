import { useState, type FormEvent } from 'react'
import { requestCode } from '../data/auth'

export function EmailForm({ onSent }: { onSent: (email: string) => void }) {
  const [email, setEmail] = useState('')
  const [error, setError] = useState('')
  const [sending, setSending] = useState(false)

  async function send(event: FormEvent) {
    event.preventDefault()
    const address = email.trim().toLowerCase()
    if (!/^\S+@\S+\.\S+$/.test(address)) return setError('Vul een geldig e-mailadres in.')

    setSending(true)
    try {
      await requestCode(address)
      onSent(address)
    } catch {
      setError('Er is geen verbinding. Probeer het opnieuw.')
      setSending(false)
    }
  }

  return (
    <form className="form" onSubmit={send} noValidate>
      <label>
        E-mailadres
        <input
          type="email"
          autoComplete="email"
          autoFocus
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
      </label>
      <button className="button" type="submit" disabled={sending}>
        Stuur code
      </button>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </form>
  )
}

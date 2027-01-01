import { useState } from 'react'
import { useNavigate } from 'react-router'
import { declinePush, getPushState } from '../data/push'
import { askForPush, usePush } from './usePush'

/** Asks once on every phone, because a phone does not allow notifications by itself. */
export function PushQuestion() {
  const { state, hasDeclined } = usePush()
  const [busy, setBusy] = useState(false)
  const navigate = useNavigate()
  if (state !== 'off' || hasDeclined) return null

  async function turnOn() {
    setBusy(true)
    await askForPush()
    setBusy(false)
    // Nothing is sent until they choose what they want.
    if (getPushState() === 'on') void navigate('/settings')
  }

  return (
    <section className="notice push-question">
      <strong>Pushmeldingen aanzetten?</strong>
      <p>Kies in de instellingen zelf waarvan je een melding krijgt.</p>
      <div>
        <button className="button secondary" type="button" disabled={busy} onClick={declinePush}>
          Niet nu
        </button>
        <button className="button" type="button" disabled={busy} onClick={turnOn}>
          Aanzetten
        </button>
      </div>
    </section>
  )
}

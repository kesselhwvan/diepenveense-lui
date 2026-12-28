import { useState } from 'react'
import { declinePush } from '../data/push'
import { askForPush, usePush } from './usePush'

/** Asks once on every phone, because a phone does not allow notifications by itself. */
export function PushQuestion() {
  const { state, hasDeclined } = usePush()
  const [busy, setBusy] = useState(false)
  if (state !== 'off' || hasDeclined) return null

  async function turnOn() {
    setBusy(true)
    await askForPush()
    setBusy(false)
  }

  return (
    <section className="notice push-question">
      <strong>Meldingen op je telefoon?</strong>
      <p>Dan hoor je het als iemand je toevoegt of een lijst is verrekend.</p>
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

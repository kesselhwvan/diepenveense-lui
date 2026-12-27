import { useState } from 'react'
import { updateNow } from '../update'

/** Shows the version and looks for a newer one. */
export function UpdateButton() {
  const [status, setStatus] = useState(`Versie ${__APP_VERSION__}`)
  const [busy, setBusy] = useState(false)

  async function check() {
    setBusy(true)
    setStatus('Zoeken naar een nieuwe versie…')
    try {
      await updateNow()
      setStatus(`Versie ${__APP_VERSION__} is de nieuwste.`)
    } catch {
      setStatus('Zoeken is niet gelukt. Probeer het opnieuw.')
    }
    setBusy(false)
  }

  return (
    <div>
      <button className="button secondary" type="button" disabled={busy} onClick={check}>
        App bijwerken
      </button>
      <small role="status">{status}</small>
    </div>
  )
}

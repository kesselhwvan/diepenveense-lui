import { useState } from 'react'
import { updateNow } from '../update'

/** Shows the version, or how looking for a newer one goes. */
export function UpdateButton() {
  const [status, setStatus] = useState(`Versie ${__APP_VERSION__}`)
  const [busy, setBusy] = useState(false)

  async function check() {
    setBusy(true)
    setStatus('Zoeken…')
    try {
      await updateNow()
      setStatus(`${__APP_VERSION__} is de nieuwste`)
    } catch {
      setStatus('Zoeken is niet gelukt')
    }
    setBusy(false)
  }

  return (
    <button className="button secondary update-button" type="button" disabled={busy} onClick={check}>
      App bijwerken
      <small role="status">{status}</small>
    </button>
  )
}

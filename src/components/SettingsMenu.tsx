import { useState } from 'react'
import { updateNow } from '../update'
import { BarMenu } from './BarMenu'

/** The gear icon, with things about the app itself. */
export function SettingsMenu() {
  return (
    <BarMenu
      label="Instellingen"
      icon={
        <>
          <circle cx="12" cy="12" r="3" />
          <path d="M10.1 4.8L10.3 2.1L13.7 2.1L13.9 4.8L15.8 5.6L17.8 3.9L20.1 6.2L18.4 8.2L19.2 10.1L21.9 10.3L21.9 13.7L19.2 13.9L18.4 15.8L20.1 17.8L17.8 20.1L15.8 18.4L13.9 19.2L13.7 21.9L10.3 21.9L10.1 19.2L8.2 18.4L6.2 20.1L3.9 17.8L5.6 15.8L4.8 13.9L2.1 13.7L2.1 10.3L4.8 10.1L5.6 8.2L3.9 6.2L6.2 3.9L8.2 5.6z" />
        </>
      }
    >
      <UpdateButton />
    </BarMenu>
  )
}

/** Shows the version and looks for a newer one. */
function UpdateButton() {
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
    <>
      <button className="button secondary" type="button" disabled={busy} onClick={check}>
        App bijwerken
      </button>
      <small role="status">{status}</small>
    </>
  )
}

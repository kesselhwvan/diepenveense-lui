import { useEffect, useRef, useState } from 'react'
import { logOut } from '../data/auth'
import { lists } from '../data/expenses'
import { updateNow } from '../update'
import { useStore } from './useStore'

/** The profile icon, which opens a small menu with your name and the way to log out. */
export function ProfileMenu() {
  const [open, setOpen] = useState(false)
  const container = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    function closeOutside(event: PointerEvent) {
      if (!container.current?.contains(event.target as Node)) setOpen(false)
    }
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('pointerdown', closeOutside)
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('pointerdown', closeOutside)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [open])

  return (
    <div className="profile" ref={container}>
      <button
        className="bar-button"
        type="button"
        aria-label="Profiel"
        data-press-now
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="12" cy="12" r="10" />
          <circle cx="12" cy="10" r="3.25" />
          <path d="M5.5 19.5a7 7 0 0 1 13 0" />
        </svg>
      </button>
      {open && <Profile />}
    </div>
  )
}

function Profile() {
  const { data, failed } = useStore(lists)
  const name = data?.people.find((person) => person.id === data.currentPersonId)?.name

  return (
    <div className="profile-menu">
      <p>
        <strong>{name ?? (failed ? 'Je naam kon niet worden geladen.' : 'Laden…')}</strong>
        {data?.isAdmin && <small>Admin</small>}
      </p>
      <UpdateButton />
      <button className="button secondary" type="button" onClick={logOut}>
        Uitloggen
      </button>
    </div>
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

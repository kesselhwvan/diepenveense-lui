import { Link } from 'react-router'
import { LockIcon } from './LockIcon'
import type { Group } from './types'

interface GroupButtonsProps {
  group: Group
  /** What the user calls it, such as "Lijst". */
  noun: string
  editPage: string
  onLock: (locked: boolean) => Promise<void>
}

/** Two square buttons: one to edit the group, one that shows and changes the lock. */
export function GroupButtons({ group, noun, editPage, onLock }: GroupButtonsProps) {
  async function toggleLock() {
    try {
      await onLock(!group.locked)
    } catch {
      window.alert('Dat is niet gelukt. Probeer het opnieuw.')
    }
  }

  return (
    <div className="square-buttons">
      <Link to={editPage} aria-label={`${noun} wijzigen`} data-press-now>
        <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <circle cx="5" cy="12" r="2" />
          <circle cx="12" cy="12" r="2" />
          <circle cx="19" cy="12" r="2" />
        </svg>
      </Link>
      <button
        type="button"
        aria-label={group.locked ? 'Gesloten, tik om te openen' : 'Open, tik om te sluiten'}
        data-press-now
        onClick={toggleLock}
      >
        <LockIcon locked={group.locked} />
      </button>
    </div>
  )
}

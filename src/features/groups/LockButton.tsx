import { LockIcon } from './LockIcon'

interface LockButtonProps {
  locked: boolean
  /** Can fail if it is saved at once. */
  onLock: (locked: boolean) => void | Promise<void>
}

/** A square button that shows whether a list or date poll is locked, and changes it. */
export function LockButton({ locked, onLock }: LockButtonProps) {
  async function toggle() {
    try {
      await onLock(!locked)
    } catch {
      window.alert('Dat is niet gelukt. Probeer het opnieuw.')
    }
  }

  return (
    <button
      className="square-button"
      type="button"
      aria-label={locked ? 'Gesloten, tik om te openen' : 'Open, tik om te sluiten'}
      data-press-now
      onClick={toggle}
    >
      <LockIcon locked={locked} />
    </button>
  )
}

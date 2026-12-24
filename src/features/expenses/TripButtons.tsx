import { Link } from 'react-router'
import { setTripLocked } from '../../data/expenses'
import { LockIcon } from './LockIcon'
import type { Trip } from './types'

interface TripButtonsProps {
  trip: Trip
  onChanged: () => void
  onError: (message: string) => void
}

/** Two square buttons: one to edit the list, one that shows and changes the lock. */
export function TripButtons({ trip, onChanged, onError }: TripButtonsProps) {
  async function toggleLock() {
    try {
      await setTripLocked(trip.id, !trip.locked)
      onChanged()
    } catch {
      onError('Dat is niet gelukt. Probeer het opnieuw.')
    }
  }

  return (
    <div className="square-buttons">
      <Link to={`/expenses/${trip.id}/edit`} aria-label="Lijst bewerken">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="5" cy="12" r="2" />
          <circle cx="12" cy="12" r="2" />
          <circle cx="19" cy="12" r="2" />
        </svg>
        Bewerken
      </Link>
      <button
        type="button"
        aria-label={trip.locked ? 'Gesloten, tik om te openen' : 'Open, tik om te sluiten'}
        onClick={toggleLock}
      >
        <LockIcon locked={trip.locked} />
        {trip.locked ? 'Gesloten' : 'Open'}
      </button>
    </div>
  )
}

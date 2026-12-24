import { useState } from 'react'
import { setTripLocked } from '../../data/expenses'
import { LockIcon } from './LockIcon'
import type { Trip } from './types'

/** Shows whether friends can join the list, with a button to change that. */
export function LockTrip({ trip, onChanged }: { trip: Trip; onChanged: () => void }) {
  const [error, setError] = useState('')

  async function toggle() {
    try {
      await setTripLocked(trip.id, !trip.locked)
      onChanged()
    } catch {
      setError('Dat is niet gelukt. Probeer het opnieuw.')
    }
  }

  return (
    <>
      <div className="lock-trip">
        <LockIcon locked={trip.locked} />
        <span>{trip.locked ? 'Niemand kan erbij' : 'Vrienden kunnen meedoen'}</span>
        <button className="text-link" type="button" onClick={toggle}>
          {trip.locked ? 'Van slot halen' : 'Op slot zetten'}
        </button>
      </div>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </>
  )
}

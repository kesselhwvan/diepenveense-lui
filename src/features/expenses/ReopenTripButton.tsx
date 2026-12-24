import { useState } from 'react'
import { isTooManyTrips, reopenTrip } from '../../data/expenses'
import { maxOpenTrips } from './types'

export function ReopenTripButton({ tripId, onReopened }: { tripId: string; onReopened: () => void }) {
  const [error, setError] = useState('')

  async function reopen() {
    try {
      await reopenTrip(tripId)
      onReopened()
    } catch (failure) {
      setError(
        isTooManyTrips(failure)
          ? `Wie deze lijst maakte, heeft al ${maxOpenTrips} open lijsten.`
          : 'De lijst kon niet worden heropend. Probeer het opnieuw.',
      )
    }
  }

  return (
    <>
      <button className="button secondary" type="button" onClick={reopen}>
        Lijst heropenen (admin)
      </button>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </>
  )
}

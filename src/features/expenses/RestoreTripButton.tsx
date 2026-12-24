import { useState } from 'react'
import { useGoBack } from '../../components/useGoBack'
import { isTooManyTrips, restoreTrip } from '../../data/expenses'
import { maxOpenTrips } from './types'

export function RestoreTripButton({ tripId }: { tripId: string }) {
  const goBack = useGoBack('/expenses')
  const [error, setError] = useState('')

  async function restore() {
    try {
      await restoreTrip(tripId)
      goBack()
    } catch (failure) {
      setError(
        isTooManyTrips(failure)
          ? `Er zijn al ${maxOpenTrips} open lijsten. Verreken er eerst een.`
          : 'De lijst kon niet worden teruggezet. Probeer het opnieuw.',
      )
    }
  }

  return (
    <>
      <button className="button" type="button" onClick={restore}>
        Lijst terugzetten (admin)
      </button>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </>
  )
}

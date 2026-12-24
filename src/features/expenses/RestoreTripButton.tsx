import { useState } from 'react'
import { useGoBack } from '../../components/useGoBack'
import { restoreTrip } from '../../data/expenses'

export function RestoreTripButton({ tripId }: { tripId: string }) {
  const goBack = useGoBack('/expenses')
  const [error, setError] = useState('')

  async function restore() {
    try {
      await restoreTrip(tripId)
      goBack()
    } catch {
      setError('De lijst kon niet worden teruggezet. Probeer het opnieuw.')
    }
  }

  return (
    <>
      <button className="button" type="button" onClick={restore}>
        Lijst terugzetten
      </button>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </>
  )
}

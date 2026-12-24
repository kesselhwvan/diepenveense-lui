import { useState } from 'react'
import { useGoBack } from '../../components/useGoBack'
import { deleteTrip } from '../../data/expenses'

export function DeleteTripButton({ tripId }: { tripId: string }) {
  const goBack = useGoBack('/expenses')
  const [error, setError] = useState('')

  async function remove() {
    if (!window.confirm('Deze lijst naar de prullenbak verplaatsen?')) return
    try {
      await deleteTrip(tripId)
      goBack()
    } catch {
      setError('De lijst kon niet worden verwijderd. Probeer het opnieuw.')
    }
  }

  return (
    <>
      <button className="button danger" type="button" onClick={remove}>
        Lijst verwijderen (admin)
      </button>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </>
  )
}

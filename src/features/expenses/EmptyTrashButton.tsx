import { useState } from 'react'
import { eraseTrips } from '../../data/expenses'
import type { Trip } from './types'

interface EmptyTrashButtonProps {
  trips: Trip[]
  onEmptied: () => void
}

export function EmptyTrashButton({ trips, onEmptied }: EmptyTrashButtonProps) {
  const [error, setError] = useState('')

  async function empty() {
    const names = trips.map((trip) => trip.name).join(', ')
    const question = `Voor altijd verwijderen: ${names}? Dit kun je niet ongedaan maken.`
    if (!window.confirm(question)) return
    try {
      await eraseTrips(trips.map((trip) => trip.id))
      onEmptied()
    } catch {
      setError('De prullenbak kon niet worden geleegd. Probeer het opnieuw.')
    }
  }

  return (
    <>
      <button className="button danger" type="button" onClick={empty}>
        Prullenbak leegmaken (admin)
      </button>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </>
  )
}

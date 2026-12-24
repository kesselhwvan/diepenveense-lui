import { useState } from 'react'
import { saveTextFile } from '../../components/saveFile'
import { listLog, listPeople } from '../../data/expenses'
import { formatLogbook, logbookFileName } from './logbook'
import type { Trip } from './types'

/** Downloads every change that was ever saved to the list, as a text file. */
export function LogbookButton({ trip }: { trip: Trip }) {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function download() {
    setBusy(true)
    setError('')
    try {
      const [lines, people] = await Promise.all([listLog(trip.id), listPeople()])
      await saveTextFile(logbookFileName(trip.name), formatLogbook(trip.name, lines, people))
    } catch {
      setError('Het logboek kon niet worden gedownload. Probeer het opnieuw.')
    }
    setBusy(false)
  }

  return (
    <>
      <button className="button secondary" type="button" disabled={busy} onClick={download}>
        Logboek downloaden
      </button>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </>
  )
}

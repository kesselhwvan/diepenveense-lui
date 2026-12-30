import { useState } from 'react'
import { ErrorText } from '../../components/ErrorText'
import { Switch } from '../../components/Switch'
import { setReady } from '../../data/expenses'
import { isMember } from '../groups/types'
import { notReady, type Trip } from './types'

interface ReadyCardProps {
  trip: Trip
  /** Leave out for only the count, without the switch. */
  currentPersonId?: string
  /** Whether some expenses are still only on this phone. */
  isWaiting?: boolean
}

export const notSentText =
  'Er staan nog uitgaven alleen op je telefoon. Dit kan zodra die zijn verstuurd.'

/** Signing off when all your expenses are on the list, and who still has to. */
export function ReadyCard({ trip, currentPersonId, isWaiting }: ReadyCardProps) {
  const [error, setError] = useState('')
  const waiting = notReady(trip)
  const total = trip.members.length

  async function change(ready: boolean) {
    if (ready && isWaiting) return setError(notSentText)
    setError('')
    try {
      await setReady(trip.id, ready)
    } catch {
      setError('Opslaan is niet gelukt. Probeer het opnieuw.')
    }
  }

  return (
    <div className="ready">
      {currentPersonId && isMember(trip, currentPersonId) && (
        <label>
          <span>
            <strong>Ik ben klaar</strong>
            <small>Alles staat erin, of ik had niets</small>
          </span>
          <Switch isOn={trip.readyIds.includes(currentPersonId)} onChange={change} />
        </label>
      )}
      <ErrorText text={error === notSentText && !isWaiting ? '' : error} />
      {waiting.length === 0 ? (
        <p className="positive">
          <strong>Iedereen is klaar</strong>
        </p>
      ) : (
        <details>
          <summary>
            <span>
              <strong>
                {total - waiting.length}/{total}
              </strong>{' '}
              klaar
            </span>
          </summary>
          <p>Nog niet klaar: {waiting.map((person) => person.name).join(', ')}</p>
        </details>
      )}
    </div>
  )
}

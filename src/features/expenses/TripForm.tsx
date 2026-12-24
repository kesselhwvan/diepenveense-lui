import { useState, type FormEvent } from 'react'
import { isTooManyTrips } from '../../data/expenses'
import { maxOpenTrips, type Person, type Trip } from './types'

interface TripFormProps {
  people: Person[]
  currentPersonId: string
  /** The list to edit. Leave out for a new list. */
  trip?: Trip
  /** These people cannot be removed, because the balances would no longer add up. */
  peopleWithExpenses?: Set<string>
  /** Only an admin can make a list without being on it. */
  canLeaveOutSelf?: boolean
  submitLabel: string
  onSave: (name: string, memberIds: string[]) => Promise<void>
}

export function TripForm({
  people,
  currentPersonId,
  trip,
  peopleWithExpenses,
  canLeaveOutSelf = false,
  submitLabel,
  onSave,
}: TripFormProps) {
  const [name, setName] = useState(trip?.name ?? '')
  const [memberIds, setMemberIds] = useState(
    trip ? trip.members.map((member) => member.id) : [currentPersonId],
  )
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  function toggleMember(id: string) {
    setError('')
    setMemberIds(
      memberIds.includes(id) ? memberIds.filter((other) => other !== id) : [...memberIds, id],
    )
  }

  async function save(event: FormEvent) {
    event.preventDefault()
    if (!name.trim()) return setError('Vul een naam in.')
    if (memberIds.length === 0) return setError('Kies wie er meedoen.')

    setSaving(true)
    try {
      await onSave(name.trim(), memberIds)
    } catch (failure) {
      setError(
        isTooManyTrips(failure)
          ? `Je hebt al ${maxOpenTrips} open lijsten gemaakt. Verreken er eerst een.`
          : 'De lijst kon niet worden opgeslagen. Probeer het opnieuw.',
      )
      setSaving(false)
    }
  }

  return (
    <form className="form" onSubmit={save} noValidate>
      <label>
        Naam
        <input
          autoFocus={!trip}
          autoComplete="off"
          maxLength={60}
          value={name}
          onChange={(event) => {
            setName(event.target.value)
            setError('')
          }}
        />
      </label>
      <fieldset>
        <legend>Wie doen er mee?</legend>
        {trip?.locked && <p>De lijst is op slot. Haal hem van het slot om iemand toe te voegen.</p>}
        {people.map((person) => {
          const isCurrentPerson = person.id === currentPersonId
          const hasExpenses = peopleWithExpenses?.has(person.id) ?? false
          const isNew = !trip?.members.some((member) => member.id === person.id)
          return (
            <label key={person.id} className="checkbox">
              <input
                type="checkbox"
                checked={memberIds.includes(person.id)}
                disabled={
                  (isCurrentPerson && !canLeaveOutSelf) || hasExpenses || (trip?.locked && isNew)
                }
                onChange={() => toggleMember(person.id)}
              />
              <span>
                {person.name}
                {isCurrentPerson && ' (jij)'}
                {isCurrentPerson && canLeaveOutSelf && <small> uitvinken kan (admin)</small>}
                {hasExpenses && !isCurrentPerson && <small> staat in een uitgave</small>}
              </span>
            </label>
          )
        })}
      </fieldset>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <button className="button" type="submit" disabled={saving}>
        {submitLabel}
      </button>
    </form>
  )
}

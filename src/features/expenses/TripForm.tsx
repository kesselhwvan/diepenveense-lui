import { useState, type FormEvent } from 'react'
import { plainKeyboard } from '../../components/plainKeyboard'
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
  isAdmin?: boolean
  submitLabel: string
  onSave: (name: string, memberIds: string[]) => Promise<void>
}

export function TripForm({
  people,
  currentPersonId,
  trip,
  peopleWithExpenses,
  isAdmin = false,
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

  /** Some people must stay on the list, and nobody can join or leave a closed one. */
  function isFixed(id: string): boolean {
    return (
      (trip?.locked ?? false) ||
      (id === currentPersonId && !trip && !isAdmin) ||
      (peopleWithExpenses?.has(id) ?? false)
    )
  }

  const everyone = people.every((person) => memberIds.includes(person.id))

  /** Ticks everyone, or everyone but you off again. */
  function toggleEveryone() {
    setError('')
    setMemberIds(
      people
        .map((person) => person.id)
        .filter((id) => !everyone || id === currentPersonId || isFixed(id)),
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
        Naam (verplicht)
        <input
          autoFocus={!trip}
          {...plainKeyboard}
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
        {trip?.locked && <p>De lijst is gesloten. Open hem eerst om te wijzigen wie er meedoen.</p>}
        {!trip?.locked && (
          <label className="checkbox everyone">
            <input type="checkbox" checked={everyone} onChange={toggleEveryone} />
            <strong>Iedereen</strong>
          </label>
        )}
        {people.map((person) => {
          const isCurrentPerson = person.id === currentPersonId
          const hasExpenses = peopleWithExpenses?.has(person.id) ?? false
          return (
            <label key={person.id} className="checkbox">
              <input
                type="checkbox"
                checked={memberIds.includes(person.id)}
                disabled={isFixed(person.id)}
                onChange={() => toggleMember(person.id)}
              />
              <span>
                {person.name}
                {isCurrentPerson && ' (jij)'}
                {isCurrentPerson && !trip && isAdmin && <small> uitvinken kan (admin)</small>}
                {hasExpenses && !trip?.locked && <small> staat in een uitgave</small>}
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

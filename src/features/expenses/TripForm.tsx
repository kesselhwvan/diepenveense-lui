import { useState, type FormEvent } from 'react'
import type { Person, Trip } from './types'

interface TripFormProps {
  people: Person[]
  currentPersonId: string
  /** The list to edit. Leave out for a new list. */
  trip?: Trip
  /** These people cannot be removed, because the balances would no longer add up. */
  peopleWithExpenses?: Set<string>
  submitLabel: string
  onSave: (name: string, members: Person[]) => Promise<void>
}

export function TripForm({
  people,
  currentPersonId,
  trip,
  peopleWithExpenses,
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
    setMemberIds(
      memberIds.includes(id) ? memberIds.filter((other) => other !== id) : [...memberIds, id],
    )
  }

  async function save(event: FormEvent) {
    event.preventDefault()
    if (!name.trim()) return setError('Vul een naam in.')

    setSaving(true)
    try {
      await onSave(
        name.trim(),
        people.filter((person) => memberIds.includes(person.id)),
      )
    } catch {
      setError('De lijst kon niet worden opgeslagen. Probeer het opnieuw.')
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
        {people.map((person) => {
          const isCurrentPerson = person.id === currentPersonId
          const hasExpenses = peopleWithExpenses?.has(person.id) ?? false
          return (
            <label key={person.id} className="checkbox">
              <input
                type="checkbox"
                checked={memberIds.includes(person.id)}
                disabled={isCurrentPerson || hasExpenses}
                onChange={() => toggleMember(person.id)}
              />
              <span>
                {person.name}
                {isCurrentPerson && ' (jij)'}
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

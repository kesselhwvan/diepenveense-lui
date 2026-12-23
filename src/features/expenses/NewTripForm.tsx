import { useState, type FormEvent } from 'react'
import type { Person } from './types'

interface NewTripFormProps {
  people: Person[]
  currentPerson: Person
  onSave: (name: string, members: Person[]) => Promise<void>
}

export function NewTripForm({ people, currentPerson, onSave }: NewTripFormProps) {
  const [name, setName] = useState('')
  const [memberIds, setMemberIds] = useState([currentPerson.id])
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
          autoFocus
          autoComplete="off"
          maxLength={60}
          placeholder="Bijvoorbeeld: etentje vrijdag"
          value={name}
          onChange={(event) => {
            setName(event.target.value)
            setError('')
          }}
        />
      </label>
      <fieldset>
        <legend>Wie doen er mee?</legend>
        {people.map((person) => (
          <label key={person.id} className="checkbox">
            <input
              type="checkbox"
              checked={memberIds.includes(person.id)}
              disabled={person.id === currentPerson.id}
              onChange={() => toggleMember(person.id)}
            />
            {person.name}
            {person.id === currentPerson.id && ' (jij)'}
          </label>
        ))}
      </fieldset>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <button className="button" type="submit" disabled={saving}>
        Lijst maken
      </button>
    </form>
  )
}

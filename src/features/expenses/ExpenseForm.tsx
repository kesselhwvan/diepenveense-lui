import { useState, type FormEvent } from 'react'
import { splitByTimes } from './balances'
import { parseCents } from './money'
import { TimesStepper } from './TimesStepper'
import type { NewExpense, Trip } from './types'
import { useExpenseDraft } from './useExpenseDraft'

interface ExpenseFormProps {
  trip: Trip
  currentPersonId: string
  onSave: (expense: NewExpense) => Promise<void>
}

export function ExpenseForm({ trip, currentPersonId, onSave }: ExpenseFormProps) {
  const { draft, setDraft, clearDraft } = useExpenseDraft(trip.id, {
    amount: '',
    description: '',
    payerId: currentPersonId,
    times: {},
  })
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const people = trip.members.map((member) => ({
    personId: member.id,
    times: draft.times[member.id] ?? 1,
  }))

  async function save(event: FormEvent) {
    event.preventDefault()
    const cents = parseCents(draft.amount)
    if (cents === null) return setError('Vul een bedrag in, bijvoorbeeld 12,50.')
    if (people.every((person) => person.times === 0)) return setError('Kies minstens één persoon.')

    setSaving(true)
    try {
      await onSave({
        tripId: trip.id,
        payerId: draft.payerId,
        cents,
        description: draft.description.trim(),
        date: today(),
        shares: splitByTimes(cents, people),
      })
      clearDraft()
    } catch {
      setError('De uitgave kon niet worden opgeslagen. Probeer het opnieuw.')
      setSaving(false)
    }
  }

  return (
    <form className="form" onSubmit={save} noValidate>
      <label>
        Bedrag (€)
        <input
          className="amount-input"
          inputMode="decimal"
          autoComplete="off"
          autoFocus
          placeholder="0,00"
          value={draft.amount}
          onChange={(event) => setDraft({ ...draft, amount: event.target.value })}
        />
      </label>
      <label>
        Omschrijving (optioneel)
        <input
          value={draft.description}
          maxLength={200}
          onChange={(event) => setDraft({ ...draft, description: event.target.value })}
        />
      </label>
      <label>
        Betaald door
        <select
          value={draft.payerId}
          onChange={(event) => setDraft({ ...draft, payerId: event.target.value })}
        >
          {trip.members.map((member) => (
            <option key={member.id} value={member.id}>
              {member.name}
            </option>
          ))}
        </select>
      </label>
      <fieldset>
        <legend>Verdeeld over</legend>
        {trip.members.map((member) => (
          <TimesStepper
            key={member.id}
            name={member.name}
            times={draft.times[member.id] ?? 1}
            onChange={(times) =>
              setDraft({ ...draft, times: { ...draft.times, [member.id]: times } })
            }
          />
        ))}
      </fieldset>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <button className="button" type="submit" disabled={saving}>
        Uitgave opslaan
      </button>
    </form>
  )
}

/** Today in the phone's own time zone, as YYYY-MM-DD. */
function today(): string {
  const now = new Date()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${now.getFullYear()}-${month}-${day}`
}

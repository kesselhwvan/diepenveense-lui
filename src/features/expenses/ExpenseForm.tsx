import { useState, type FormEvent } from 'react'
import { splitEqually } from './balances'
import { parseCents } from './money'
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
    sharedByIds: trip.members.map((member) => member.id),
  })
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  function toggleSharedBy(personId: string) {
    const sharedByIds = draft.sharedByIds.includes(personId)
      ? draft.sharedByIds.filter((id) => id !== personId)
      : [...draft.sharedByIds, personId]
    setDraft({ ...draft, sharedByIds })
  }

  async function save(event: FormEvent) {
    event.preventDefault()
    const cents = parseCents(draft.amount)
    if (cents === null) return setError('Vul een bedrag in, bijvoorbeeld 12,50.')
    if (draft.sharedByIds.length === 0) return setError('Kies minstens één persoon.')

    setSaving(true)
    try {
      await onSave({
        tripId: trip.id,
        payerId: draft.payerId,
        cents,
        description: draft.description.trim(),
        date: today(),
        shares: splitEqually(cents, draft.sharedByIds),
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
          maxLength={100}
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
        <legend>Gelijk verdeeld over</legend>
        {trip.members.map((member) => (
          <label key={member.id} className="checkbox">
            <input
              type="checkbox"
              checked={draft.sharedByIds.includes(member.id)}
              onChange={() => toggleSharedBy(member.id)}
            />
            {member.name}
          </label>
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

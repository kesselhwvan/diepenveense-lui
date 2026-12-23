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
    if (cents === null) return setError('Enter an amount, such as 12,50.')
    if (draft.sharedByIds.length === 0) return setError('Choose at least one person to share it.')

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
      setError('Could not save the expense. Try again.')
      setSaving(false)
    }
  }

  return (
    <form className="form" onSubmit={save} noValidate>
      <label>
        Amount (€)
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
        Description (optional)
        <input
          value={draft.description}
          maxLength={100}
          onChange={(event) => setDraft({ ...draft, description: event.target.value })}
        />
      </label>
      <label>
        Paid by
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
        <legend>Shared equally by</legend>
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
        Save expense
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

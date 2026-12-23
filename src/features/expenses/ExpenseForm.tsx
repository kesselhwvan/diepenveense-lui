import { useState, type FormEvent } from 'react'
import { splitByTimes } from './balances'
import { centsToInput, parseCents } from './money'
import { TimesStepper } from './TimesStepper'
import type { Expense, NewExpense, Trip } from './types'
import { type ExpenseDraft, useExpenseDraft } from './useExpenseDraft'

interface ExpenseFormProps {
  trip: Trip
  currentPersonId: string
  /** The expense to edit. Leave out for a new expense. */
  expense?: Expense
  onSave: (expense: NewExpense) => Promise<void>
  onDelete?: () => Promise<void>
}

export function ExpenseForm({
  trip,
  currentPersonId,
  expense,
  onSave,
  onDelete,
}: ExpenseFormProps) {
  const { draft, setDraft, clearDraft } = useExpenseDraft(
    expense?.id ?? trip.id,
    expense
      ? draftFromExpense(expense, trip)
      : { amount: '', description: '', payerId: currentPersonId, times: {} },
    expense !== undefined,
  )
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  // A saved draft can name a payer who has since been removed from the list.
  const payerId = trip.members.some((member) => member.id === draft.payerId)
    ? draft.payerId
    : currentPersonId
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
        payerId,
        cents,
        description: draft.description.trim(),
        date: expense?.date ?? today(),
        shares: splitByTimes(cents, people),
      })
      clearDraft()
    } catch {
      setError('De uitgave kon niet worden opgeslagen. Probeer het opnieuw.')
      setSaving(false)
    }
  }

  async function remove() {
    if (!onDelete || !window.confirm('Deze uitgave verwijderen?')) return
    setSaving(true)
    try {
      await onDelete()
      clearDraft()
    } catch {
      setError('De uitgave kon niet worden verwijderd. Probeer het opnieuw.')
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
          autoFocus={!expense}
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
          value={payerId}
          onChange={(event) => setDraft({ ...draft, payerId: event.target.value })}
        >
          {trip.members.map((member) => (
            <option key={member.id} value={member.id}>
              {member.name}
              {member.id === currentPersonId && ' (jij)'}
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
      {onDelete && (
        <button className="button danger" type="button" disabled={saving} onClick={remove}>
          Uitgave verwijderen
        </button>
      )}
    </form>
  )
}

function draftFromExpense(expense: Expense, trip: Trip): ExpenseDraft {
  const times = trip.members.map((member) => {
    const share = expense.shares.find((other) => other.personId === member.id)
    return [member.id, share?.times ?? 0]
  })
  return {
    amount: centsToInput(expense.cents),
    description: expense.description,
    payerId: expense.payerId,
    times: Object.fromEntries(times),
  }
}

/** Today in the phone's own time zone, as YYYY-MM-DD. */
function today(): string {
  const now = new Date()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${now.getFullYear()}-${month}-${day}`
}

import { useState, type FormEvent } from 'react'
import { today } from '../../components/days'
import { plainKeyboard } from '../../components/plainKeyboard'
import { splitByTimes } from './balances'
import { centsToInput, maxExpenseCents, parseCents } from './money'
import { TimesStepper } from './TimesStepper'
import type { Expense, NewExpense, Trip } from './types'
import { type ExpenseDraft, useExpenseDraft } from './useExpenseDraft'

interface ExpenseFormProps {
  trip: Trip
  currentPersonId: string
  /** The expense to edit. Leave out for a new expense. */
  expense?: Expense
  /** Marks the delete button as one that only an admin sees. */
  asAdmin?: boolean
  onSave: (expense: NewExpense) => Promise<void>
  onDelete?: () => Promise<void>
}

export function ExpenseForm({
  trip,
  currentPersonId,
  expense,
  asAdmin,
  onSave,
  onDelete,
}: ExpenseFormProps) {
  const isMember = (id: string) => trip.members.some((member) => member.id === id)
  // An admin can add an expense without being on the list.
  const defaultPayerId = isMember(currentPersonId)
    ? currentPersonId
    : (trip.members[0]?.id ?? currentPersonId)
  const { draft, setDraft, clearDraft } = useExpenseDraft(
    expense?.id ?? trip.id,
    expense
      ? draftFromExpense(expense, trip)
      : { amount: '', description: '', payerId: defaultPayerId, times: {} },
    expense !== undefined,
  )
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  // A saved draft can name a payer who has since been removed from the list.
  const payerId = isMember(draft.payerId) ? draft.payerId : defaultPayerId
  const people = trip.members.map((member) => ({
    personId: member.id,
    times: draft.times[member.id] ?? 0,
  }))

  function shareEqually() {
    const times = Object.fromEntries(trip.members.map((member) => [member.id, 1]))
    setDraft({ ...draft, times })
  }

  async function save(event: FormEvent) {
    event.preventDefault()
    const cents = parseCents(draft.amount)
    if (cents === null) return setError('Vul een bedrag in, bijvoorbeeld 12,50.')
    if (cents > maxExpenseCents) return setError('Het bedrag mag niet hoger zijn dan € 10.000.')
    const description = draft.description.trim()
    if (!description) return setError('Vul een omschrijving in.')
    if (people.every((person) => person.times === 0)) return setError('Kies minstens één persoon.')

    setSaving(true)
    try {
      await onSave({
        tripId: trip.id,
        payerId,
        cents,
        description,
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
          className="large-input"
          inputMode="decimal"
          {...plainKeyboard}
          autoFocus={!expense}
          placeholder="0,00"
          value={draft.amount}
          onChange={(event) => setDraft({ ...draft, amount: event.target.value })}
        />
      </label>
      <label>
        Omschrijving (verplicht)
        <input
          {...plainKeyboard}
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
        <button className="button secondary" type="button" onClick={shareEqually}>
          Iedereen 1 keer
        </button>
        {trip.members.map((member) => (
          <TimesStepper
            key={member.id}
            name={member.name}
            times={draft.times[member.id] ?? 0}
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
          {asAdmin ? 'Uitgave verwijderen (admin)' : 'Uitgave verwijderen'}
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

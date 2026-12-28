import { useEffect, useLayoutEffect, useState, type FormEvent } from 'react'
import { ErrorText } from '../../components/ErrorText'
import { DateField } from '../../components/DateField'
import { today } from '../../components/days'
import { isDeletedByOther } from '../../data/expenses'
import { splitAgain } from './balances'
import { centsToInput, maxExpenseCents, parseCents } from './money'
import { formatPercent, parsePercent, percentToInput } from './percent'
import { percentLeft, ShareFields } from './ShareFields'
import type { Expense, NewExpense, Trip } from './types'
import { type ExpenseDraft, useExpenseDraft } from './useExpenseDraft'

interface ExpenseFormProps {
  /** For the button that saves, which is outside the form. */
  id: string
  /** Whether it is being saved or deleted right now. */
  busy: boolean
  onBusy: (busy: boolean) => void
  /** Tells whether the notice about a newer version is there, which has to be answered before saving. */
  onBlocked: (blocked: boolean) => void
  trip: Trip
  currentPersonId: string
  /** The expense to edit. Leave out for a new expense. */
  expense?: Expense
  /** Gets the version that someone started from. Returns false if there is a newer one by now. */
  onSave: (expense: NewExpense, version?: number) => Promise<boolean>
}

const changedByOther = 'Iemand anders heeft deze uitgave net gewijzigd.'

export function ExpenseForm({
  id,
  busy,
  onBusy,
  onBlocked,
  trip,
  currentPersonId,
  expense,
  onSave,
}: ExpenseFormProps) {
  const isMember = (id: string) => trip.members.some((member) => member.id === id)
  // An admin can add an expense without being on the list.
  const defaultPayerId = isMember(currentPersonId)
    ? currentPersonId
    : (trip.members[0]?.id ?? currentPersonId)
  const { draft, setDraft, isChanged, startOver, clearDraft } = useExpenseDraft(
    expense?.id ?? trip.id,
    expense
      ? draftFromExpense(expense)
      : {
          amount: '',
          description: '',
          payerId: defaultPayerId,
          date: today(),
          times: {},
          inPercent: false,
          percents: {},
        },
  )
  const [error, setErrorText] = useState('')

  // Someone else changed the expense while this form was open.
  const isOutdated =
    !busy && expense !== undefined && draft.version !== undefined && draft.version !== expense.version

  const isBlocked = isOutdated && isChanged
  // Before the screen is drawn, so the button and the notice change together.
  useLayoutEffect(() => onBlocked(isBlocked), [isBlocked, onBlocked])

  function showNewVersion() {
    if (expense) startOver(draftFromExpense(expense))
    setErrorText('')
  }

  // Nothing is lost if nothing was typed.
  useEffect(() => {
    if (isOutdated && !isChanged) showNewVersion()
  })

  // A saved draft can name a payer who has since been removed from the list.
  const payerId = isMember(draft.payerId) ? draft.payerId : defaultPayerId
  /** Below the title, so it goes there in case someone has scrolled down. */
  function setError(text: string) {
    setErrorText(text)
    window.scrollTo(0, 0)
  }

  // A draft from an older version of the app can be without a date.
  const date = draft.date || today()

  async function save(event: FormEvent) {
    event.preventDefault()
    // The button is off, but the Enter key still works. The form says why at the top.
    if (isOutdated) return window.scrollTo(0, 0)
    const cents = parseCents(draft.amount)
    if (cents === null) return setError('Vul een bedrag in, bijvoorbeeld 12,50.')
    if (cents > maxExpenseCents) return setError('Het bedrag mag niet hoger zijn dan €10.000.')
    const description = draft.description.trim()
    if (!description) return setError('Vul een omschrijving in.')
    const people = trip.members.map(({ id }) => ({
      personId: id,
      times: draft.inPercent ? parsePercent(draft.percents[id] ?? '') : (draft.times[id] ?? 0),
    }))
    if (!everyoneFilledIn(people)) return setError('Vul percentages in, bijvoorbeeld 25 of 33,33.')
    if (draft.inPercent) {
      const left = percentLeft(trip.members, draft.percents)
      if (left > 0) return setError(`Verdeel precies 100%. Er is nog ${formatPercent(left)} over.`)
      if (left < 0) return setError(`Verdeel precies 100%. Nu is het ${formatPercent(-left)} te veel.`)
    }
    if (people.every((person) => person.times === 0)) return setError('Kies minstens één persoon.')

    onBusy(true)
    try {
      const isSaved = await onSave(
        {
          tripId: trip.id,
          payerId,
          cents,
          description,
          date,
          inPercent: draft.inPercent,
          shares: splitAgain(cents, people, expense),
        },
        draft.version,
      )
      if (isSaved) return clearDraft()
      setError(changedByOther)
      onBusy(false)
    } catch (failure) {
      setError(
        isDeletedByOther(failure)
          ? 'Iemand anders heeft deze uitgave net verwijderd.'
          : 'De uitgave kon niet worden opgeslagen. Probeer het opnieuw.',
      )
      onBusy(false)
    }
  }

  return (
    <form id={id} className="form" onSubmit={save} noValidate>
      {isBlocked ? (
        <div className="notice" role="alert">
          <p>{changedByOther}</p>
          <button className="button secondary" type="button" onClick={showNewVersion}>
            Nieuwe versie tonen
          </button>
        </div>
      ) : (
        <ErrorText text={error} />
      )}
      <div className="amount-and-payer">
        <label>
          Bedrag (€)
          <input
            inputMode="decimal"
            autoComplete="off"
            autoFocus={!expense}
            placeholder="0,00"
            // As long as the highest amount, 10.000,00.
            maxLength={9}
            value={draft.amount}
            onChange={(event) => setDraft({ ...draft, amount: event.target.value })}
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
      </div>
      <div className="description-and-date">
        <label>
          Omschrijving
          <input
            value={draft.description}
            maxLength={200}
            onChange={(event) => setDraft({ ...draft, description: event.target.value })}
          />
        </label>
        <DateField
          label="Datum"
          value={date}
          onChange={(day) => setDraft({ ...draft, date: day })}
        />
      </div>
      <ShareFields
        members={trip.members}
        draft={draft}
        onChange={(changed) => setDraft({ ...draft, ...changed })}
      />
    </form>
  )
}

type Weighed = { personId: string; times: number }

function everyoneFilledIn(people: { personId: string; times: number | null }[]): people is Weighed[] {
  return people.every((person) => person.times !== null)
}

function draftFromExpense(expense: Expense): ExpenseDraft {
  const { inPercent, shares } = expense
  const filledIn = <Value,>(value: (times: number) => Value) =>
    Object.fromEntries(shares.map((share) => [share.personId, value(share.times)]))
  return {
    amount: centsToInput(expense.cents),
    description: expense.description,
    payerId: expense.payerId,
    date: expense.date,
    times: inPercent ? {} : filledIn((times) => times),
    inPercent,
    percents: inPercent ? filledIn(percentToInput) : {},
    percentsFrom: inPercent ? {} : undefined,
    version: expense.version,
  }
}

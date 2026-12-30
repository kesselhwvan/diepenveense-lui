import { useId, useRef } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router'
import { Page } from '../../components/Page'
import { useGoBack } from '../../components/useGoBack'
import { useStore } from '../../components/useStore'
import { closedExpenses } from '../../data/expenses'
import { deleteExpense, isChangedByOther, saveExpense } from '../../data/saveExpense'
import { personName } from '../groups/personName'
import { canOpen, isMember } from '../groups/types'
import { ExpenseDetails } from './ExpenseDetails'
import { ExpenseForm } from './ExpenseForm'
import { isOpen, type Expense, type NewExpense } from './types'
import { useEditLock } from './useEditLock'
import { keepDraft, type ExpenseDraft } from './useExpenseDraft'
import { useLists } from './useLists'

/** Adds an expense, or shows one if the address contains an expense. */
export function ExpensePage() {
  const { tripId = '', expenseId } = useParams()
  const back = `/expenses/${tripId}`
  const goBack = useGoBack(back)
  const formId = useId()
  const navigate = useNavigate()
  const hasLeft = useRef(false)
  const { data, failed, isLatest } = useLists()
  const trip = data?.trips.find((other) => other.id === tripId)
  const isClosed = trip !== undefined && !isOpen(trip)
  const closed = useStore(isClosed ? closedExpenses(tripId) : null)

  // Stays on the screen while it is being deleted.
  const shown = useRef<Expense>(undefined)
  const expenses = isClosed ? closed.data : data?.expenses
  shown.current = expenses?.find((other) => other.id === expenseId) ?? shown.current
  const expense = shown.current
  const title = expenseId ? 'Uitgave wijzigen' : 'Uitgave toevoegen'

  // One that is only on this phone cannot be changed by someone else.
  useEditLock(isClosed || expense?.waiting ? undefined : expenseId, data?.currentPersonId, (editorId) => {
    window.alert(`${personName(data!.people, editorId)} is deze uitgave aan het wijzigen.`)
    goBack()
  })

  if (failed || closed.failed) {
    return (
      <Page title={title} back={back}>
        <p>Deze lijst kon niet worden geladen.</p>
      </Page>
    )
  }
  const isFound =
    trip && canOpen(trip, data!.currentPersonId) && (expenseId ? expense : !isClosed)
  if (!isFound) {
    if (!isLatest || !closed.isLatest) return <Page title={title} back={back} loading />
    // The page of the list tells what is going on.
    return <Navigate to={back} replace />
  }

  const enteredById = expense?.enteredById
  const enteredBy =
    enteredById && enteredById !== expense.payerId
      ? `Ingevoerd door ${personName(data!.people, enteredById)}`
      : undefined

  if (isClosed) {
    return (
      <Page title={expense!.description || 'Uitgave'} subtitle={enteredBy} back={back}>
        <ExpenseDetails expense={expense!} members={trip.members} />
      </Page>
    )
  }

  /** Goes back at once, and returns whether this is the first tap. */
  function leave(): boolean {
    if (hasLeft.current) return false
    hasLeft.current = true
    goBack()
    return true
  }

  /** Deletes the expense, or discards a new one. */
  function remove() {
    if (!window.confirm(expense ? 'Deze uitgave verwijderen?' : 'Deze uitgave weggooien?')) return
    if (!leave() || !expense) return
    deleteExpense(expense.id).catch(() =>
      window.alert(`${expense.description} is niet verwijderd. Probeer het opnieuw.`),
    )
  }

  /**
   * Does not wait. Only if saving fails, the form opens again. A new expense stays on the phone
   * until it is sent, so that fails only if the phone is full.
   */
  function save(changed: NewExpense, draft: ExpenseDraft) {
    if (!leave()) return
    saveExpense(changed, expenseId, draft.version).catch((failure) => {
      const isChanged = isChangedByOther(failure)
      const reason = isChanged
        ? 'Iemand anders heeft deze uitgave net gewijzigd.'
        : 'Probeer het opnieuw.'
      window.alert(`${changed.description} is niet opgeslagen. ${reason}`)
      if (isChanged) return
      keepDraft(expenseId ?? tripId, draft)
      void navigate(expenseId ? `${back}/expense/${expenseId}` : `${back}/add`)
    })
  }

  // Only an admin gets this far without being on the list.
  const asAdmin = !isMember(trip, data!.currentPersonId)

  return (
    <Page
      title={asAdmin ? `${title} (admin)` : title}
      subtitle={enteredBy}
      back={back}
      stickyTitle
      action={
        <div className="title-buttons">
          <button
            className="square-button"
            type="button"
            aria-label={expense ? 'Uitgave verwijderen' : 'Uitgave weggooien'}
            onClick={remove}
          >
            <BinIcon />
          </button>
          <button
            className="square-button primary"
            type="submit"
            form={formId}
            aria-label="Opslaan"
          >
            <SaveIcon />
          </button>
        </div>
      }
    >
      <ExpenseForm
        id={formId}
        trip={trip}
        currentPersonId={data!.currentPersonId}
        expense={expense}
        onSave={save}
      />
    </Page>
  )
}

const iconStyle = {
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.75,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': true,
} as const

function SaveIcon() {
  return (
    <svg {...iconStyle}>
      <path d="M5 3.5h11l4.5 4.5v11a1.5 1.5 0 0 1-1.5 1.5H5A1.5 1.5 0 0 1 3.5 19V5A1.5 1.5 0 0 1 5 3.5Z" />
      <path d="M7.5 3.5v5h7v-5M7 20.5v-7h10v7" />
    </svg>
  )
}

function BinIcon() {
  return (
    <svg {...iconStyle}>
      <path d="M4 6.5h16M9 6.5v-3h6v3M6 6.5l1 14h10l1-14M10 10.5v6M14 10.5v6" />
    </svg>
  )
}

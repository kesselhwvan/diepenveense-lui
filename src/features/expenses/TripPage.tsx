import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { Page } from '../../components/Page'
import { useLoad } from '../../components/useLoad'
import {
  getCurrentPersonId,
  getTrip,
  joinTrip,
  listExpenses,
  settleTrip,
} from '../../data/expenses'
import { BalanceList } from './BalanceList'
import { calculateBalances, settle } from './balances'
import { DeleteTripButton } from './DeleteTripButton'
import { ExpenseList } from './ExpenseList'
import { PaymentList } from './PaymentList'
import { participants } from './personName'
import { ReopenTripButton } from './ReopenTripButton'
import { RestoreTripButton } from './RestoreTripButton'
import { TripButtons } from './TripButtons'
import { canOpen, isMember } from './types'

export function TripPage() {
  const { tripId = '' } = useParams()
  const [error, setError] = useState('')
  const [lockError, setLockError] = useState('')
  const [changes, setChanges] = useState(0)
  const loaded = useLoad(
    () => Promise.all([getTrip(tripId), listExpenses(tripId), getCurrentPersonId()]),
    `${tripId}/${changes}`,
  )
  const back = '/expenses'

  if (loaded.status === 'loading') return <Page title="Lijst" back={back} loading />
  if (loaded.status === 'error') {
    return (
      <Page title="Lijst" back={back}>
        <p>Deze lijst kon niet worden geladen.</p>
      </Page>
    )
  }

  const [trip, expenses, currentPersonId] = loaded.data
  if (!trip) return <Page title="Lijst niet gevonden" back={back} />

  async function join() {
    try {
      await joinTrip(tripId)
      setError('')
      setChanges(changes + 1)
    } catch {
      setError('Meedoen is niet gelukt. Probeer het opnieuw.')
    }
  }

  if (trip.deleted) {
    return (
      <Page title={trip.name} subtitle={participants(trip)} back={back}>
        <p>Deze lijst staat in de prullenbak.</p>
        {trip.canManage && <RestoreTripButton tripId={trip.id} />}
        {canOpen(trip, currentPersonId) && (
          <>
            <h2>Uitgaven</h2>
            <ExpenseList expenses={expenses} members={trip.members} editable={false} />
          </>
        )}
      </Page>
    )
  }

  const joinButton = (
    <button className="button" type="button" onClick={join}>
      Meedoen
    </button>
  )

  if (!canOpen(trip, currentPersonId)) {
    return (
      <Page title={trip.name} subtitle={participants(trip)} back={back}>
        {trip.settled ? (
          <p>Deze lijst is verrekend. Je deed niet mee.</p>
        ) : trip.locked ? (
          <p>
            Deze lijst is gesloten. Wil je meedoen? Vraag een deelnemer om de lijst te openen.
          </p>
        ) : (
          <>
            <p>Je doet nog niet mee. Doe mee om uitgaven te zien en toe te voegen.</p>
            {joinButton}
          </>
        )}
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
      </Page>
    )
  }

  const balances = calculateBalances(trip.members.map((member) => member.id), expenses)

  // The other half of the list is shown now, so start at its top.
  function reload() {
    setError('')
    setChanges(changes + 1)
    window.scrollTo(0, 0)
  }

  async function close() {
    const question =
      'Deze lijst verrekenen? Daarna kun je geen uitgaven meer toevoegen of wijzigen. Alleen een admin kan de lijst weer heropenen.'
    if (!window.confirm(question)) return
    try {
      await settleTrip(tripId)
      reload()
    } catch {
      setError('De lijst kon niet worden verrekend. Probeer het opnieuw.')
    }
  }

  return (
    <Page
      title={trip.name}
      subtitle={participants(trip)}
      back={back}
      action={
        !trip.settled && (
          <TripButtons
            trip={trip}
            onChanged={() => {
              setLockError('')
              setChanges(changes + 1)
            }}
            onError={setLockError}
          />
        )
      }
    >
      {lockError && (
        <p className="error" role="alert">
          {lockError}
        </p>
      )}
      {!isMember(trip, currentPersonId) && (
        <p>Je staat niet op deze lijst. Je ziet en bewerkt hem als admin.</p>
      )}
      {trip.settled ? (
        <>
          <p>Deze lijst is verrekend.</p>
          <h2>Wie betaalt wie</h2>
          <PaymentList payments={settle(balances)} members={trip.members} />
        </>
      ) : (
        <Link className="button" to={`/expenses/${trip.id}/add`}>
          Uitgave toevoegen
        </Link>
      )}
      <h2>Uitgaven</h2>
      <ExpenseList expenses={expenses} members={trip.members} editable={!trip.settled} />
      <h2>Saldo</h2>
      <BalanceList balances={balances} members={trip.members} />
      {!trip.settled && expenses.length > 0 && (
        <button className="button secondary" type="button" onClick={close}>
          Verrekenen
        </button>
      )}
      {!isMember(trip, currentPersonId) && !trip.settled && !trip.locked && joinButton}
      {trip.settled && trip.canManage && (
        <ReopenTripButton tripId={trip.id} onReopened={reload} />
      )}
      {trip.canManage && <DeleteTripButton tripId={trip.id} />}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </Page>
  )
}

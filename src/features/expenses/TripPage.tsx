import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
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
import { calculateBalances } from './balances'
import { DeleteTripButton } from './DeleteTripButton'
import { ExpenseList } from './ExpenseList'
import { LockTrip } from './LockTrip'
import { participants } from './personName'
import { RestoreTripButton } from './RestoreTripButton'
import { canOpen, isMember } from './types'

export function TripPage() {
  const { tripId = '' } = useParams()
  const navigate = useNavigate()
  const [error, setError] = useState('')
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
      <Page title={trip.name} back={back}>
        <p className="participants">{participants(trip)}</p>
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
      <Page title={trip.name} back={back}>
        <p className="participants">{participants(trip)}</p>
        {trip.settled ? (
          <p>Deze lijst is verrekend. Je deed niet mee.</p>
        ) : trip.locked ? (
          <p>
            Deze lijst is op slot. Wil je meedoen? Vraag een deelnemer om de lijst van het slot te
            halen.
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

  const settlePath = `/expenses/${trip.id}/settle`
  const balances = calculateBalances(trip.members.map((member) => member.id), expenses)

  async function settle() {
    if (!window.confirm('Deze lijst verrekenen?')) return
    try {
      await settleTrip(tripId)
      navigate(settlePath)
    } catch {
      setError('De lijst kon niet worden verrekend. Probeer het opnieuw.')
    }
  }

  return (
    <Page
      title={trip.name}
      back={back}
      action={
        !trip.settled && (
          <Link className="text-link" to={`/expenses/${trip.id}/edit`}>
            Lijst bewerken
          </Link>
        )
      }
    >
      <p className="participants">{participants(trip)}</p>
      {!isMember(trip, currentPersonId) && (
        <p>Je staat niet op deze lijst. Je ziet en bewerkt hem als admin.</p>
      )}
      {!trip.settled && <LockTrip trip={trip} onChanged={() => setChanges(changes + 1)} />}
      {trip.settled ? (
        <Link className="button" to={settlePath}>
          Verrekend: bekijk wie wie betaalt
        </Link>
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
        <button className="button secondary" type="button" onClick={settle}>
          Verrekenen
        </button>
      )}
      {!isMember(trip, currentPersonId) && !trip.settled && !trip.locked && joinButton}
      {trip.canManage && <DeleteTripButton tripId={trip.id} />}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </Page>
  )
}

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
import { participants } from './personName'
import { RestoreTripButton } from './RestoreTripButton'
import { isMember } from './types'

export function TripPage() {
  const { tripId = '' } = useParams()
  const navigate = useNavigate()
  const [error, setError] = useState('')
  const [joined, setJoined] = useState(false)
  const loaded = useLoad(
    () => Promise.all([getTrip(tripId), listExpenses(tripId), getCurrentPersonId()]),
    `${tripId}/${joined}`,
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
      setJoined(true)
    } catch {
      setError('Meedoen is niet gelukt. Probeer het opnieuw.')
    }
  }

  if (trip.deleted) {
    return (
      <Page title={trip.name} back={back}>
        <p className="participants">{participants(trip)}</p>
        <p>Deze lijst staat in de prullenbak.</p>
        {trip.canDelete && <RestoreTripButton tripId={trip.id} />}
        {isMember(trip, currentPersonId) && (
          <>
            <h2>Uitgaven</h2>
            <ExpenseList expenses={expenses} members={trip.members} editable={false} />
          </>
        )}
      </Page>
    )
  }

  if (!isMember(trip, currentPersonId)) {
    return (
      <Page title={trip.name} back={back}>
        <p className="participants">{participants(trip)}</p>
        {trip.settled ? (
          <p>Deze lijst is verrekend. Je deed niet mee.</p>
        ) : (
          <>
            <p>Je doet nog niet mee. Doe mee om uitgaven te zien en toe te voegen.</p>
            <button className="button" type="button" onClick={join}>
              Meedoen
            </button>
          </>
        )}
        {trip.canDelete && <DeleteTripButton tripId={trip.id} />}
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
      {trip.canDelete && <DeleteTripButton tripId={trip.id} />}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </Page>
  )
}

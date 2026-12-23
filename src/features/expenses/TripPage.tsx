import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { Page } from '../../components/Page'
import { useLoad } from '../../components/useLoad'
import { getTrip, listExpenses, settleTrip } from '../../data/expenses'
import { BalanceList } from './BalanceList'
import { calculateBalances } from './balances'
import { ExpenseList } from './ExpenseList'

export function TripPage() {
  const { tripId = '' } = useParams()
  const navigate = useNavigate()
  const [error, setError] = useState('')
  const loaded = useLoad(() => Promise.all([getTrip(tripId), listExpenses(tripId)]), tripId)
  const back = { to: '/expenses', label: 'Wie betaalt wat' }

  if (loaded.status === 'loading') return <Page title="Lijst" back={back} />
  if (loaded.status === 'error') {
    return (
      <Page title="Lijst" back={back}>
        <p>Deze lijst kon niet worden geladen.</p>
      </Page>
    )
  }

  const [trip, expenses] = loaded.data
  if (!trip) return <Page title="Lijst niet gevonden" back={back} />

  const settlePath = `/expenses/${trip.id}/settle`
  const balances = calculateBalances(trip.members.map((member) => member.id), expenses)

  async function settle() {
    try {
      await settleTrip(tripId)
      navigate(settlePath)
    } catch {
      setError('De lijst kon niet worden verrekend. Probeer het opnieuw.')
    }
  }

  return (
    <Page title={trip.name} back={back}>
      <div className="heading-row">
        <span>{trip.members.map((member) => member.name).join(', ')}</span>
        {!trip.settled && (
          <Link className="text-link" to={`/expenses/${trip.id}/edit`}>
            Bewerken
          </Link>
        )}
      </div>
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
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </Page>
  )
}

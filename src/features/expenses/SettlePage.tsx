import { useState } from 'react'
import { Navigate, useParams } from 'react-router'
import { Page } from '../../components/Page'
import { useGoBack } from '../../components/useGoBack'
import { useLoad } from '../../components/useLoad'
import { getCurrentPersonId, getTrip, listExpenses, reopenTrip } from '../../data/expenses'
import { calculateBalances, settle } from './balances'
import { PaymentList } from './PaymentList'
import { isMember } from './types'

export function SettlePage() {
  const { tripId = '' } = useParams()
  const goBack = useGoBack(`/expenses/${tripId}`)
  const [error, setError] = useState('')
  const loaded = useLoad(
    () => Promise.all([getTrip(tripId), listExpenses(tripId), getCurrentPersonId()]),
    tripId,
  )
  const title = 'Wie betaalt wie'
  const back = { to: `/expenses/${tripId}`, label: 'Lijst' }

  if (loaded.status === 'loading') return <Page title={title} back={back} loading />
  if (loaded.status === 'error') {
    return (
      <Page title={title} back={back}>
        <p>Deze lijst kon niet worden geladen.</p>
      </Page>
    )
  }

  const [trip, expenses, currentPersonId] = loaded.data
  if (!trip?.settled || !isMember(trip, currentPersonId)) {
    return <Navigate to={back.to} replace />
  }

  const balances = calculateBalances(trip.members.map((member) => member.id), expenses)

  async function reopen() {
    try {
      await reopenTrip(tripId)
      goBack()
    } catch {
      setError('De lijst kon niet worden heropend. Probeer het opnieuw.')
    }
  }

  return (
    <Page title={title} back={{ ...back, label: trip.name }}>
      <PaymentList payments={settle(balances)} members={trip.members} />
      <p>Deze lijst is verrekend. Klopt er iets niet? Heropen de lijst om uitgaven te wijzigen.</p>
      <button className="button secondary" type="button" onClick={reopen}>
        Lijst heropenen
      </button>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </Page>
  )
}

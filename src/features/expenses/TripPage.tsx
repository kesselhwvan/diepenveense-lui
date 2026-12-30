import { useMemo } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { ActionButton } from '../../components/ActionButton'
import { Page } from '../../components/Page'
import { saveTextFile } from '../../components/saveFile'
import { useGoBack } from '../../components/useGoBack'
import { useStore } from '../../components/useStore'
import {
  closedExpenses,
  deleteTrip,
  isTooManyTrips,
  joinTrip,
  listLog,
  reopenTrip,
  restoreTrip,
  settleTrip,
  type Lists,
} from '../../data/expenses'
import { DeleteGroupButton } from '../groups/DeleteGroupButton'
import { EditButton } from '../groups/EditButton'
import { JoinPage } from '../groups/JoinPage'
import { participants } from '../groups/personName'
import { canOpen, isMember, memberIds } from '../groups/types'
import { BalanceList } from './BalanceList'
import { calculateBalances } from './balances'
import { ExpenseList } from './ExpenseList'
import { formatLogbook, logbookFileName } from './logbook'
import { notSentText, ReadyCard } from './ReadyCard'
import { RefusedExpenses } from './RefusedExpenses'
import { SettlementSummary } from './SettlementSummary'
import { TripTabs } from './TripTabs'
import { maxOpenTrips, notReady, type Expense, type Trip } from './types'
import { useLists } from './useLists'

const back = '/expenses'

export function TripPage() {
  const { tripId = '', tab } = useParams()
  const { data, failed, isLatest } = useLists()

  const trip = data?.trips.find((other) => other.id === tripId)
  // The same array as long as the data stays the same, so the page does not draw it again.
  const openExpenses = useMemo(
    () => data?.expenses.filter((expense) => expense.tripId === tripId),
    [data, tripId],
  )
  const closed = useStore(trip?.settled || trip?.deleted ? closedExpenses(tripId) : null)

  if (failed) {
    return (
      <Page title="Lijst" back={back}>
        <p>Deze lijst kon niet worden geladen.</p>
      </Page>
    )
  }
  if (!data || (!trip && !isLatest)) return <Page title="Lijst" back={back} loading />
  if (!trip) return <Page title="Lijst niet gevonden" back={back} />

  if (!canOpen(trip, data.currentPersonId)) {
    return (
      <JoinPage
        group={trip}
        noun="lijst"
        back={back}
        closedText={trip.settled ? 'Deze lijst is verrekend. Je deed niet mee.' : undefined}
        invitation="Je doet nog niet mee. Doe mee om uitgaven te zien en toe te voegen."
        onJoin={() => joinTrip(tripId)}
      />
    )
  }

  const expenses = trip.settled || trip.deleted ? closed.data : openExpenses
  if (!expenses) {
    return (
      <Page title={trip.name} back={back} loading={!closed.failed}>
        {closed.failed && <p>De uitgaven konden niet worden geladen.</p>}
      </Page>
    )
  }

  const content = { trip, expenses, data }
  if (trip.deleted) return <TrashedTrip {...content} />

  return (
    <Page
      title={trip.name}
      back={back}
      action={
        !trip.settled && <EditButton label="Lijst wijzigen" to={`/expenses/${tripId}/edit`} />
      }
    >
      <TripTabs tripId={tripId} current={tab} />
      <RefusedExpenses data={data} tripId={tripId} />
      {!isMember(trip, data.currentPersonId) && (
        <p>Je staat niet op deze lijst. Je ziet en bewerkt hem als admin.</p>
      )}
      {tab === 'balance' ? (
        <Balance {...content} />
      ) : tab === 'settlement' ? (
        <Settlement {...content} />
      ) : (
        <Transactions {...content} />
      )}
    </Page>
  )
}

interface ContentProps {
  trip: Trip
  expenses: Expense[]
  data: Lists
}

function Transactions({ trip, expenses, data: { currentPersonId } }: ContentProps) {
  return (
    <>
      {!trip.settled && (
        <Link className="button" to={`/expenses/${trip.id}/add`}>
          Uitgave toevoegen
        </Link>
      )}
      {!trip.settled && expenses.length > 0 && (
        <ReadyCard
          trip={trip}
          currentPersonId={currentPersonId}
          isWaiting={expenses.some((expense) => expense.waiting)}
        />
      )}
      <ExpenseList
        expenses={expenses}
        members={trip.members}
        currentPersonId={currentPersonId}
      />
    </>
  )
}

function Balance({ trip, expenses, data: { currentPersonId } }: ContentProps) {
  return (
    <>
      <BalanceList
        balances={calculateBalances(memberIds(trip), expenses)}
        members={trip.members}
        currentPersonId={currentPersonId}
      />
      {!trip.settled && expenses.length > 0 && (
        <>
          <ReadyCard trip={trip} />
          <SettleButton trip={trip} expenses={expenses} />
        </>
      )}
    </>
  )
}

function Settlement({ trip, expenses, data: { people, currentPersonId } }: ContentProps) {
  if (!trip.settled) {
    return expenses.length > 0 ? (
      <>
        <p>Deze lijst is nog niet verrekend.</p>
        <ReadyCard trip={trip} />
        <SettleButton trip={trip} expenses={expenses} />
      </>
    ) : (
      <p>Er is nog niets om te verrekenen.</p>
    )
  }

  return (
    <>
      <SettlementSummary trip={trip} expenses={expenses} currentPersonId={currentPersonId} />
      <Link className="button secondary" to={`/expenses/${trip.id}/payments`}>
        Wie betaalt wie
      </Link>
      <ActionButton
        label="Logboek downloaden"
        look="secondary"
        action={async () => {
          const text = formatLogbook(trip.name, await listLog(trip.id), people)
          await saveTextFile(logbookFileName(trip.name), text)
        }}
        errorText="Het logboek kon niet worden gedownload. Probeer het opnieuw."
      />
      {trip.canManage && (
        <ActionButton
          label="Lijst heropenen (admin)"
          look="secondary"
          action={() => reopenTrip(trip.id)}
          errorText={(error) => describe(error, 'heropend')}
        />
      )}
      <DeleteGroupButton
        group={trip}
        noun="lijst"
        isEmpty={expenses.length === 0}
        currentPersonId={currentPersonId}
        overview={back}
        steps={1}
        onDelete={() => deleteTrip(trip.id)}
      />
    </>
  )
}

function SettleButton({ trip, expenses }: { trip: Trip; expenses: Expense[] }) {
  const navigate = useNavigate()
  const isEveryoneReady = notReady(trip).length === 0
  const isWaiting = expenses.some((expense) => expense.waiting)
  return (
    <ActionButton
      // Forgets the error once everything is sent.
      key={String(isWaiting)}
      label="Verrekenen"
      look="secondary"
      question={`${isEveryoneReady ? 'Deze lijst verrekenen?' : 'Nog niet iedereen is klaar. Toch verrekenen?'} Daarna kun je geen uitgaven meer toevoegen of wijzigen. Alleen een admin kan de lijst weer heropenen.`}
      action={async () => {
        if (isWaiting) throw new Error('Not everything is sent.')
        await settleTrip(trip.id)
        navigate(`/expenses/${trip.id}/settlement`, { replace: true })
      }}
      errorText={isWaiting ? notSentText : 'De lijst kon niet worden verrekend. Probeer het opnieuw.'}
    />
  )
}

function TrashedTrip({ trip, expenses, data: { people, currentPersonId } }: ContentProps) {
  const goBack = useGoBack(back)
  return (
    <Page title={trip.name} subtitle={participants(trip, people)} back={back}>
      <p>Deze lijst staat in de prullenbak.</p>
      {trip.canManage && (
        <ActionButton
          label="Lijst terugzetten (admin)"
          action={async () => {
            await restoreTrip(trip.id)
            goBack()
          }}
          errorText={(error) => describe(error, 'teruggezet')}
        />
      )}
      <ExpenseList
        expenses={expenses}
        members={trip.members}
        currentPersonId={currentPersonId}
      />
    </Page>
  )
}

function describe(error: unknown, done: string): string {
  return isTooManyTrips(error)
    ? `Wie deze lijst maakte, heeft al ${maxOpenTrips} open lijsten.`
    : `De lijst kon niet worden ${done}. Probeer het opnieuw.`
}

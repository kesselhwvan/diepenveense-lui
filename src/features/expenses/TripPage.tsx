import { Link, useParams } from 'react-router'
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
  lists,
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
import { calculateBalances, settle } from './balances'
import { ExpenseList } from './ExpenseList'
import { formatLogbook, logbookFileName } from './logbook'
import { PaymentList } from './PaymentList'
import { isOpen, maxOpenTrips, type Trip } from './types'

const back = '/expenses'

export function TripPage() {
  const { tripId = '' } = useParams()
  const { data, failed, isLatest } = useStore(lists)

  if (failed) {
    return (
      <Page title="Lijst" back={back}>
        <p>Deze lijst kon niet worden geladen.</p>
      </Page>
    )
  }
  const trip = data?.trips.find((other) => other.id === tripId)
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
  if (!isOpen(trip)) return <ClosedTripPage trip={trip} data={data} />

  const expenses = data.expenses.filter((expense) => expense.tripId === tripId)
  return (
    <Page
      title={trip.name}
      back={back}
      action={<EditButton label="Lijst wijzigen" to={`/expenses/${tripId}/edit`} />}
    >
      {!isMember(trip, data.currentPersonId) && (
        <p>Je staat niet op deze lijst. Je ziet en bewerkt hem als admin.</p>
      )}
      <Link className="button" to={`/expenses/${tripId}/add`}>
        Uitgave toevoegen
      </Link>
      <h2>Uitgaven</h2>
      <ExpenseList
        expenses={expenses}
        members={trip.members}
        currentPersonId={data.currentPersonId}
        editable
      />
      <h2>Balans</h2>
      <BalanceList balances={calculateBalances(memberIds(trip), expenses)} members={trip.members} />
      {expenses.length > 0 && (
        <ActionButton
          label="Verrekenen"
          look="secondary"
          question="Deze lijst verrekenen? Daarna kun je geen uitgaven meer toevoegen of wijzigen. Alleen een admin kan de lijst weer heropenen."
          action={async () => {
            await settleTrip(tripId)
            // Who pays whom is at the top.
            window.scrollTo(0, 0)
          }}
          errorText="De lijst kon niet worden verrekend. Probeer het opnieuw."
        />
      )}
      {trip.canManage && <DeleteGroupButton noun="lijst" back={back} onDelete={() => deleteTrip(tripId)} />}
    </Page>
  )
}

/** A list that is settled or in the trash. Nothing in it can change. */
function ClosedTripPage({ trip, data }: { trip: Trip; data: Lists }) {
  const { people, currentPersonId } = data
  const goBack = useGoBack(back)
  const { data: expenses, failed } = useStore(closedExpenses(trip.id))
  const balances = calculateBalances(memberIds(trip), expenses ?? [])

  if (!expenses) {
    return (
      <Page title={trip.name} back={back} loading={!failed}>
        {failed && <p>De uitgaven konden niet worden geladen.</p>}
      </Page>
    )
  }

  if (trip.deleted) {
    return (
      <Page title={trip.name} subtitle={participants(trip)} back={back}>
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
        <h2>Uitgaven</h2>
        <ExpenseList
        expenses={expenses}
        members={trip.members}
        currentPersonId={currentPersonId}
        editable={false}
      />
      </Page>
    )
  }

  return (
    <Page title={trip.name} back={back}>
      <p>Deze lijst is verrekend.</p>
      <h2>Wie betaalt wie</h2>
      <PaymentList payments={settle(balances)} members={trip.members} />
      <h2>Uitgaven</h2>
      <ExpenseList
        expenses={expenses}
        members={trip.members}
        currentPersonId={currentPersonId}
        editable={false}
      />
      <h2>Balans</h2>
      <BalanceList balances={balances} members={trip.members} />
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
        <>
          <ActionButton
            label="Lijst heropenen (admin)"
            look="secondary"
            action={async () => {
              await reopenTrip(trip.id)
              window.scrollTo(0, 0)
            }}
            errorText={(error) => describe(error, 'heropend')}
          />
          <DeleteGroupButton noun="lijst" back={back} onDelete={() => deleteTrip(trip.id)} />
        </>
      )}
    </Page>
  )
}

function describe(error: unknown, done: string): string {
  return isTooManyTrips(error)
    ? `Wie deze lijst maakte, heeft al ${maxOpenTrips} open lijsten.`
    : `De lijst kon niet worden ${done}. Probeer het opnieuw.`
}

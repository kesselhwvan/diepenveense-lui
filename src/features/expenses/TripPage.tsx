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
} from '../../data/expenses'
import { BalanceList } from './BalanceList'
import { calculateBalances, settle } from './balances'
import { ExpenseList } from './ExpenseList'
import { formatLogbook, logbookFileName } from './logbook'
import { PaymentList } from './PaymentList'
import { participants } from './personName'
import { TripButtons } from './TripButtons'
import {
  canOpen,
  isMember,
  isOpen,
  maxOpenTrips,
  memberIds,
  type Person,
  type Trip,
} from './types'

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

  if (!canOpen(trip, data.currentPersonId)) return <JoinPage trip={trip} />
  if (!isOpen(trip)) return <ClosedTripPage trip={trip} people={data.people} />

  const expenses = data.expenses.filter((expense) => expense.tripId === tripId)
  return (
    <Page title={trip.name} back={back} action={<TripButtons trip={trip} />}>
      {!isMember(trip, data.currentPersonId) && (
        <p>Je staat niet op deze lijst. Je ziet en bewerkt hem als admin.</p>
      )}
      <Link className="button" to={`/expenses/${tripId}/add`}>
        Uitgave toevoegen
      </Link>
      <h2>Uitgaven</h2>
      <ExpenseList expenses={expenses} members={trip.members} editable />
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
      {trip.canManage && <DeleteTripButton tripId={tripId} />}
    </Page>
  )
}

/** For someone who is not on the list. */
function JoinPage({ trip }: { trip: Trip }) {
  const canJoin = isOpen(trip) && !trip.locked
  return (
    <Page title={trip.name} subtitle={participants(trip)} back={back}>
      <p>
        {trip.deleted
          ? 'Deze lijst staat in de prullenbak.'
          : trip.settled
            ? 'Deze lijst is verrekend. Je deed niet mee.'
            : trip.locked
              ? 'Deze lijst is gesloten. Wil je meedoen? Vraag een deelnemer om de lijst te openen.'
              : 'Je doet nog niet mee. Doe mee om uitgaven te zien en toe te voegen.'}
      </p>
      {canJoin && (
        <ActionButton
          label="Meedoen"
          action={() => joinTrip(trip.id)}
          errorText="Meedoen is niet gelukt. Probeer het opnieuw."
        />
      )}
    </Page>
  )
}

/** A list that is settled or in the trash. Nothing in it can change. */
function ClosedTripPage({ trip, people }: { trip: Trip; people: Person[] }) {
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
        <ExpenseList expenses={expenses} members={trip.members} editable={false} />
      </Page>
    )
  }

  return (
    <Page title={trip.name} back={back}>
      <p>Deze lijst is verrekend.</p>
      <h2>Wie betaalt wie</h2>
      <PaymentList payments={settle(balances)} members={trip.members} />
      <h2>Uitgaven</h2>
      <ExpenseList expenses={expenses} members={trip.members} editable={false} />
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
          <DeleteTripButton tripId={trip.id} />
        </>
      )}
    </Page>
  )
}

function DeleteTripButton({ tripId }: { tripId: string }) {
  const goBack = useGoBack(back)
  return (
    <ActionButton
      label="Lijst verwijderen (admin)"
      look="danger"
      question="Deze lijst naar de prullenbak verplaatsen?"
      action={async () => {
        await deleteTrip(tripId)
        goBack()
      }}
      errorText="De lijst kon niet worden verwijderd. Probeer het opnieuw."
    />
  )
}

function describe(error: unknown, done: string): string {
  return isTooManyTrips(error)
    ? `Wie deze lijst maakte, heeft al ${maxOpenTrips} open lijsten.`
    : `De lijst kon niet worden ${done}. Probeer het opnieuw.`
}

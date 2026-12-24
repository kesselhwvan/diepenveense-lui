import { useEffect } from 'react'
import { ActionButton } from '../../components/ActionButton'
import { LinkList } from '../../components/LinkList'
import { NewButton } from '../../components/NewButton'
import { Page } from '../../components/Page'
import { useStore } from '../../components/useStore'
import { eraseTrips, lists, preloadClosedExpenses } from '../../data/expenses'
import { LockIcon } from './LockIcon'
import { participants } from './personName'
import { isMember, isOpen, maxOpenTrips, type Trip } from './types'

export function TripsPage() {
  const { data, failed } = useStore(lists)

  return (
    <Page title="Wie betaalt wat" hideTitle back="/" loading={!data && !failed}>
      {failed && <p>De lijsten konden niet worden geladen.</p>}
      {data && <TripsByStatus trips={data.trips} currentPersonId={data.currentPersonId} />}
    </Page>
  )
}

function TripsByStatus({ trips, currentPersonId }: { trips: Trip[]; currentPersonId: string }) {
  const isMine = (trip: Trip) => isMember(trip, currentPersonId)
  const open = trips.filter(isOpen)
  const current = open.filter(isMine)
  const joinable = open.filter((trip) => !isMine(trip))
  // An admin can also find it here without being on it.
  const closed = trips.filter((trip) => isMine(trip) || trip.canManage)
  const settled = closed.filter((trip) => !trip.deleted && trip.settled)
  const deleted = closed.filter((trip) => trip.deleted)
  const isFull =
    open.filter((trip) => trip.createdById === currentPersonId).length >= maxOpenTrips
  const likelyNext = settled.slice(0, 10).map((trip) => trip.id).join()
  useEffect(() => {
    if (likelyNext) void preloadClosedExpenses(likelyNext.split(','))
  }, [likelyNext])

  const erasable = deleted.filter((trip) => trip.canManage)

  return (
    <>
      <div className="with-new-button">
        <details className="archive" open>
          <summary>Mijn lijsten ({current.length})</summary>
          {isFull && (
            <p>
              Je hebt {maxOpenTrips} open lijsten gemaakt, het maximum per persoon. Verreken er een om
              een nieuwe te kunnen maken.
            </p>
          )}
          <TripList trips={current} emptyText="Nog geen lijsten. Maak er een met de plusknop." />
        </details>
        {!isFull && <NewButton to="/expenses/new" label="Nieuwe lijst" />}
      </div>
      {joinable.length > 0 && (
        <details className="archive">
          <summary>Andere lijsten ({joinable.length})</summary>
          <TripList trips={joinable} />
        </details>
      )}
      <details className="archive">
        <summary>Verrekend ({settled.length})</summary>
        <TripList trips={settled} emptyText="Verrekende lijsten komen hier te staan." />
      </details>
      <details className="archive">
        <summary>Prullenbak ({deleted.length})</summary>
        <TripList trips={deleted} emptyText="Verwijderde lijsten komen hier te staan." />
        {erasable.length > 0 && (
          <ActionButton
            label="Prullenbak leegmaken (admin)"
            look="danger"
            question={`Voor altijd verwijderen: ${erasable.map((trip) => trip.name).join(', ')}? Dit kun je niet ongedaan maken.`}
            action={() => eraseTrips(erasable.map((trip) => trip.id))}
            errorText="De prullenbak kon niet worden geleegd. Probeer het opnieuw."
          />
        )}
      </details>
    </>
  )
}

function TripList({ trips, emptyText }: { trips: Trip[]; emptyText?: string }) {
  if (trips.length === 0) return <p>{emptyText}</p>
  return (
    <LinkList
      items={trips.map((trip) => ({
        to: `/expenses/${trip.id}`,
        title: trip.name,
        subtitle: participants(trip),
        icon: isOpen(trip) && <LockIcon locked={trip.locked} />,
      }))}
    />
  )
}

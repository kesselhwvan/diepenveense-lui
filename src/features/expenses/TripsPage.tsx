import { useState } from 'react'
import { LinkList } from '../../components/LinkList'
import { NewButton } from '../../components/NewButton'
import { Page } from '../../components/Page'
import { useLoad } from '../../components/useLoad'
import { getCurrentPersonId, listTrips } from '../../data/expenses'
import { EmptyTrashButton } from './EmptyTrashButton'
import { LockIcon } from './LockIcon'
import { participants } from './personName'
import { isMember, isOpen, maxOpenTrips, type Trip } from './types'

export function TripsPage() {
  const [timesEmptied, setTimesEmptied] = useState(0)
  const loaded = useLoad(
    () => Promise.all([listTrips(), getCurrentPersonId()]),
    `trips/${timesEmptied}`,
  )

  return (
    <Page title="Wie betaalt wat" hideTitle back="/" loading={loaded.status === 'loading'}>
      {loaded.status === 'error' && <p>De lijsten konden niet worden geladen.</p>}
      {loaded.status === 'ready' && (
        <TripsByStatus
          trips={loaded.data[0]}
          currentPersonId={loaded.data[1]}
          onTrashEmptied={() => setTimesEmptied(timesEmptied + 1)}
        />
      )}
    </Page>
  )
}

interface TripsByStatusProps {
  trips: Trip[]
  currentPersonId: string
  onTrashEmptied: () => void
}

function TripsByStatus({ trips, currentPersonId, onTrashEmptied }: TripsByStatusProps) {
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
  const erasable = deleted.filter((trip) => trip.canManage)

  return (
    <>
      <div className="with-new-button">
        <details className="archive" open>
          <summary>Lijsten ({current.length})</summary>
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
        <details className="archive" open>
          <summary>Lijsten waar je niet op staat ({joinable.length})</summary>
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
        {erasable.length > 0 && <EmptyTrashButton trips={erasable} onEmptied={onTrashEmptied} />}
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

import { useEffect } from 'react'
import { Page } from '../../components/Page'
import { useStore } from '../../components/useStore'
import { eraseTrips, lists, preloadClosedExpenses, type Lists } from '../../data/expenses'
import { GroupList, Overview } from '../groups/Overview'
import { canOpen } from '../groups/types'
import { RefusedExpenses } from './RefusedExpenses'
import { isOpen, maxOpenTrips } from './types'

export function TripsPage() {
  const { data, failed } = useStore(lists)

  return (
    <Page title="WieBetaaltWat" hideTitle back="/" loading={!data && !failed}>
      {failed && <p>De lijsten konden niet worden geladen.</p>}
      {data && <RefusedExpenses data={data} />}
      {data && <Trips data={data} />}
    </Page>
  )
}

function Trips({ data: { trips, people, currentPersonId, isAdmin } }: { data: Lists }) {
  const open = trips.filter(isOpen)
  const settled = trips.filter(
    (trip) => trip.settled && !trip.deleted && canOpen(trip, currentPersonId),
  )
  const isFull = open.filter((trip) => trip.createdById === currentPersonId).length >= maxOpenTrips

  const likelyNext = settled.slice(0, 10).map((trip) => trip.id).join()
  useEffect(() => {
    if (likelyNext) void preloadClosedExpenses(likelyNext.split(','))
  }, [likelyNext])

  return (
    <Overview
      noun="lijst"
      plural="lijsten"
      path="/expenses"
      open={open}
      deleted={trips.filter((trip) => trip.deleted)}
      people={people}
      currentPersonId={currentPersonId}
      isAdmin={isAdmin}
      fullText={
        isFull
          ? `Je hebt ${maxOpenTrips} open lijsten gemaakt, het maximum per persoon. Verreken er een om een nieuwe te kunnen maken.`
          : undefined
      }
      onErase={eraseTrips}
    >
      <details className="archive">
        <summary>Verrekend ({settled.length})</summary>
        {settled.length === 0 && <p>Verrekende lijsten komen hier te staan.</p>}
        <GroupList people={people} groups={settled} path="/expenses" />
      </details>
    </Overview>
  )
}

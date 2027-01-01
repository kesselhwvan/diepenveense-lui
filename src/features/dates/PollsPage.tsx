import { formatShortDays, today } from '../../components/days'
import { Page } from '../../components/Page'
import { useStore } from '../../components/useStore'
import { erasePolls, polls } from '../../data/polls'
import { Overview } from '../groups/Overview'
import { isPast } from './polls'
import type { Poll } from './types'

export function PollsPage() {
  const { data, failed } = useStore(polls)
  const current = data?.polls.filter((poll) => !poll.deleted) ?? []

  return (
    <Page title="Datumprikker" hideTitle back="/" loading={!data && !failed}>
      {failed && <p>De datumprikkers konden niet worden geladen.</p>}
      {data && (
        <Overview
          noun="datumprikker"
          plural="datumprikkers"
          path="/dates"
          // Those of which all dates have passed come last.
          open={[...current].sort(
            (a, b) => Number(isPast(a, today())) - Number(isPast(b, today())),
          )}
          deleted={data.polls.filter((poll) => poll.deleted)}
          people={data.people}
          currentPersonId={data.currentPersonId}
          isAdmin={data.isAdmin}
          detail={describePicked}
          onErase={erasePolls}
        />
      )}
    </Page>
  )
}

function describePicked({ dates }: Poll): string | undefined {
  const picked = dates.find((date) => date.picked)
  return picked && `Geprikt: ${formatShortDays(picked.day, picked.days)}`
}

import { formatDay, today } from '../../components/days'
import { Page } from '../../components/Page'
import { useStore } from '../../components/useStore'
import { erasePolls, polls } from '../../data/polls'
import { Overview } from '../groups/Overview'
import { bestDays, isPast } from './polls'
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
          currentPersonId={data.currentPersonId}
          isAdmin={data.isAdmin}
          detail={describeBest}
          onErase={erasePolls}
        />
      )}
    </Page>
  )
}

function describeBest(poll: Poll): string | undefined {
  const best = bestDays(poll.dates)
  if (best.length === 0) return undefined
  const days = best.map((day) => formatDay(day, { weekday: 'short', day: 'numeric', month: 'short' }))
  return `Meeste ja: ${days.join(', ')}`
}

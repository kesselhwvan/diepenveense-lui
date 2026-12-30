import { formatShortDays, today } from '../../components/days'
import { Page } from '../../components/Page'
import { useStore } from '../../components/useStore'
import { erasePolls, polls } from '../../data/polls'
import { Overview } from '../groups/Overview'
import { bestDates, isPast } from './polls'
import type { Poll, PollDate } from './types'

// Of the dates that suit equally many.
const mostShown = 2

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
          detail={describeBest}
          onErase={erasePolls}
        />
      )}
    </Page>
  )
}

function describeBest(poll: Poll): string | undefined {
  const format = (dates: PollDate[]) =>
    dates.map((date) => formatShortDays(date.day, date.days)).join(', ')
  const picked = poll.dates.filter((date) => date.picked)
  if (picked.length > 0) return `Geprikt: ${format(picked)}`
  const best = bestDates(poll.dates)
  if (best.length === 0) return undefined
  const others = best.length - mostShown
  return `Favoriet: ${format(best.slice(0, mostShown))}${others > 0 ? ` en nog ${others}` : ''}`
}

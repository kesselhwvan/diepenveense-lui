import { formatDay, today } from '../../components/days'
import { LinkList } from '../../components/LinkList'
import { NewButton } from '../../components/NewButton'
import { Page } from '../../components/Page'
import { useCachedLoad } from '../../components/useCachedLoad'
import { listPolls } from '../../data/polls'
import { bestDays, isPast, pollsPageKey } from './polls'
import type { Poll } from './types'

export function PollsPage() {
  const polls = useCachedLoad(listPolls, pollsPageKey)

  return (
    <Page title="Datumprikker" hideTitle back="/" loading={polls.status === 'loading'}>
      <div className="heading-row">
        <h2>Datumprikkers</h2>
        <NewButton to="/dates/new" label="Nieuwe datumprikker" />
      </div>
      {polls.status === 'error' && <p>De datumprikkers konden niet worden geladen.</p>}
      {polls.status === 'ready' && <CurrentAndPastPolls polls={polls.data} />}
    </Page>
  )
}

function CurrentAndPastPolls({ polls }: { polls: Poll[] }) {
  const past = polls.filter((poll) => isPast(poll, today()))
  const current = polls.filter((poll) => !past.includes(poll))

  return (
    <>
      <PollList polls={current} emptyText="Nog geen datumprikkers. Maak er een met de plusknop." />
      <details className="archive">
        <summary>Archief ({past.length})</summary>
        <PollList polls={past} emptyText="Hier komen datumprikkers waarvan alle datums voorbij zijn." />
      </details>
    </>
  )
}

function PollList({ polls, emptyText }: { polls: Poll[]; emptyText: string }) {
  if (polls.length === 0) return <p>{emptyText}</p>
  return (
    <LinkList
      items={polls.map((poll) => ({
        to: `/dates/${poll.id}`,
        title: poll.name,
        subtitle: summary(poll),
      }))}
    />
  )
}

function summary(poll: Poll): string {
  const best = bestDays(poll.dates)
  if (best.length === 0) return 'Nog niemand kan'
  const days = best.map((day) => formatDay(day, { weekday: 'short', day: 'numeric', month: 'short' }))
  return `Meeste ja: ${days.join(', ')}`
}

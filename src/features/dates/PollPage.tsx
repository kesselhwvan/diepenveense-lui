import { useParams } from 'react-router'
import { Page } from '../../components/Page'
import { useLoad } from '../../components/useLoad'
import { getCurrentUserId } from '../../data/auth'
import { getPoll } from '../../data/polls'
import { PollView } from './PollView'

export function PollPage() {
  const { pollId = '' } = useParams()
  const loaded = useLoad(() => Promise.all([getPoll(pollId), getCurrentUserId()]), pollId)
  const back = '/dates'

  if (loaded.status === 'loading') return <Page title="Datumprikker" back={back} loading />
  if (loaded.status === 'error') {
    return (
      <Page title="Datumprikker" back={back}>
        <p>Deze datumprikker kon niet worden geladen.</p>
      </Page>
    )
  }

  const [poll, currentPersonId] = loaded.data
  if (!poll) return <Page title="Datumprikker niet gevonden" back={back} />

  return (
    <Page title={poll.name} back={back}>
      <PollView loadedPoll={poll} currentPersonId={currentPersonId} />
    </Page>
  )
}

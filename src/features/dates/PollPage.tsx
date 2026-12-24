import { Link, useParams } from 'react-router'
import { Page } from '../../components/Page'
import { useLoad } from '../../components/useLoad'
import { getCurrentUserId, isCurrentUserAdmin } from '../../data/auth'
import { listPeople } from '../../data/expenses'
import { getPoll } from '../../data/polls'
import { DeletePollButton } from './DeletePollButton'
import { PollView } from './PollView'

export function PollPage() {
  const { pollId = '' } = useParams()
  const loaded = useLoad(
    () =>
      Promise.all([getPoll(pollId), getCurrentUserId(), isCurrentUserAdmin(), listPeople()]),
    pollId,
  )
  const back = '/dates'

  if (loaded.status === 'loading') return <Page title="Datumprikker" back={back} loading />
  if (loaded.status === 'error') {
    return (
      <Page title="Datumprikker" back={back}>
        <p>Deze datumprikker kon niet worden geladen.</p>
      </Page>
    )
  }

  const [poll, currentPersonId, isAdmin, people] = loaded.data
  if (!poll) return <Page title="Datumprikker niet gevonden" back={back} />

  return (
    <Page
      title={poll.name}
      back={back}
      action={
        isAdmin && (
          <Link className="text-link" to={`/dates/${poll.id}/edit`}>
            Bewerken (admin)
          </Link>
        )
      }
    >
      <PollView
        loadedPoll={poll}
        currentPersonId={currentPersonId}
        peopleToAnswerFor={isAdmin ? people : []}
      />
      {isAdmin && <DeletePollButton poll={poll} />}
    </Page>
  )
}

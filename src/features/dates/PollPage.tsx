import { Link, useParams } from 'react-router'
import { ActionButton } from '../../components/ActionButton'
import { Page } from '../../components/Page'
import { useGoBack } from '../../components/useGoBack'
import { useStore } from '../../components/useStore'
import { deletePoll, polls } from '../../data/polls'
import { PollView } from './PollView'

const back = '/dates'

export function PollPage() {
  const { pollId = '' } = useParams()
  const goBack = useGoBack(back)
  const { data, failed, isLatest } = useStore(polls)

  if (failed) {
    return (
      <Page title="Datumprikker" back={back}>
        <p>Deze datumprikker kon niet worden geladen.</p>
      </Page>
    )
  }
  const poll = data?.polls.find((other) => other.id === pollId)
  if (!data || (!poll && !isLatest)) return <Page title="Datumprikker" back={back} loading />
  if (!poll) return <Page title="Datumprikker niet gevonden" back={back} />

  return (
    <Page
      title={poll.name}
      back={back}
      action={
        data.isAdmin && (
          <Link className="text-link" to={`/dates/${poll.id}/edit`}>
            Bewerken (admin)
          </Link>
        )
      }
    >
      <PollView
        poll={poll}
        currentPersonId={data.currentPersonId}
        peopleToAnswerFor={data.isAdmin ? data.people : []}
      />
      {data.isAdmin && (
        <ActionButton
          label="Datumprikker verwijderen (admin)"
          look="danger"
          question={`${poll.name} voor altijd verwijderen? Dit kun je niet ongedaan maken.`}
          action={async () => {
            await deletePoll(poll.id)
            goBack()
          }}
          errorText="De datumprikker kon niet worden verwijderd. Probeer het opnieuw."
        />
      )}
    </Page>
  )
}

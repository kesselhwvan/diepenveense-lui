import { useParams } from 'react-router'
import { ActionButton } from '../../components/ActionButton'
import { Page } from '../../components/Page'
import { Tabs } from '../../components/Tabs'
import { useGoBack } from '../../components/useGoBack'
import { useStore } from '../../components/useStore'
import { joinPoll, polls, restorePoll } from '../../data/polls'
import { EditButton } from '../groups/EditButton'
import { JoinPage } from '../groups/JoinPage'
import { participants } from '../groups/personName'
import { canOpen, isMember } from '../groups/types'
import { Favorites } from './Favorites'
import { Answers, PickedDate } from './PollView'

const back = '/dates'

export function PollPage() {
  const { pollId = '', tab } = useParams()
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

  if (!canOpen(poll, data.currentPersonId)) {
    return (
      <JoinPage
        group={poll}
        noun="datumprikker"
        back={back}
        invitation="Je doet nog niet mee. Doe mee om de datums te zien en te antwoorden."
        onJoin={() => joinPoll(pollId)}
      />
    )
  }

  if (poll.deleted) {
    return (
      <Page title={poll.name} subtitle={participants(poll, data.people)} back={back}>
        <p>Deze datumprikker staat in de prullenbak.</p>
        {poll.canManage && (
          <ActionButton
            label="Datumprikker terugzetten (admin)"
            action={async () => {
              await restorePoll(pollId)
              goBack()
            }}
            errorText="De datumprikker kon niet worden teruggezet. Probeer het opnieuw."
          />
        )}
      </Page>
    )
  }

  const address = `/dates/${pollId}`
  const isFavorites = tab === 'favorites'
  const answererId = isMember(poll, data.currentPersonId) ? data.currentPersonId : undefined
  const canPick = poll.canManage || poll.createdById === data.currentPersonId
  const picked = poll.dates.find((date) => date.picked)

  return (
    <Page
      title={poll.name}
      back={back}
      action={<EditButton label="Datumprikker wijzigen" to={`/dates/${pollId}/edit`} />}
    >
      {!answererId && (
        <p>Je staat niet op deze datumprikker. Je ziet en bewerkt hem als admin.</p>
      )}
      {picked ? (
        <PickedDate poll={poll} date={picked} answererId={answererId} canPick={canPick} />
      ) : (
        <>
          <Tabs
            tabs={[
              { name: 'Invullen', path: address },
              { name: 'Favorieten', path: `${address}/favorites` },
            ]}
            current={isFavorites ? `${address}/favorites` : address}
          />
          {isFavorites ? (
            <Favorites poll={poll} canPick={canPick} />
          ) : (
            <Answers poll={poll} answererId={answererId} />
          )}
        </>
      )}
    </Page>
  )
}

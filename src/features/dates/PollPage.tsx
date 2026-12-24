import { useParams } from 'react-router'
import { ActionButton } from '../../components/ActionButton'
import { Page } from '../../components/Page'
import { useGoBack } from '../../components/useGoBack'
import { useStore } from '../../components/useStore'
import { deletePoll, joinPoll, polls, restorePoll, setPollLocked } from '../../data/polls'
import { DeleteGroupButton } from '../groups/DeleteGroupButton'
import { GroupButtons } from '../groups/GroupButtons'
import { JoinPage } from '../groups/JoinPage'
import { participants } from '../groups/personName'
import { canOpen, isMember } from '../groups/types'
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
      <Page title={poll.name} subtitle={participants(poll)} back={back}>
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

  return (
    <Page
      title={poll.name}
      subtitle={participants(poll)}
      back={back}
      action={
        <GroupButtons
          group={poll}
          noun="Datumprikker"
          editPage={`/dates/${pollId}/edit`}
          onLock={(locked) => setPollLocked(pollId, locked)}
        />
      }
    >
      {!isMember(poll, data.currentPersonId) && (
        <p>Je staat niet op deze datumprikker. Je ziet en bewerkt hem als admin.</p>
      )}
      <PollView
        poll={poll}
        currentPersonId={data.currentPersonId}
        peopleToAnswerFor={poll.canManage ? poll.members : []}
      />
      {poll.canManage && (
        <DeleteGroupButton noun="datumprikker" back={back} onDelete={() => deletePoll(pollId)} />
      )}
    </Page>
  )
}

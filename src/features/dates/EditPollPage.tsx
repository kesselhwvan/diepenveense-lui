import { Navigate, useParams } from 'react-router'
import { Page } from '../../components/Page'
import { useGoBack } from '../../components/useGoBack'
import { useStore } from '../../components/useStore'
import { deletePoll, polls, setPollLocked, updatePoll } from '../../data/polls'
import { DeleteGroupButton } from '../groups/DeleteGroupButton'
import { GroupForm } from '../groups/GroupForm'
import { LockButton } from '../groups/LockButton'
import { canOpen } from '../groups/types'

export function EditPollPage() {
  const { pollId = '' } = useParams()
  const { data, failed, isLatest } = useStore(polls)
  const title = 'Datumprikker wijzigen'
  const back = `/dates/${pollId}`
  const goBack = useGoBack(back)

  if (failed) {
    return (
      <Page title={title} back={back}>
        <p>Deze datumprikker kon niet worden geladen.</p>
      </Page>
    )
  }
  const poll = data?.polls.find((other) => other.id === pollId)
  if (!data || !poll || poll.deleted || !canOpen(poll, data.currentPersonId)) {
    if (!isLatest) return <Page title={title} back={back} loading />
    return <Navigate to={back} replace />
  }

  const answeredIds = new Set(
    poll.dates.flatMap((date) => date.answers.map((answer) => answer.personId)),
  )

  return (
    <Page
      title={title}
      back={back}
      action={
        <LockButton locked={poll.locked} onLock={(locked) => setPollLocked(pollId, locked)} />
      }
    >
      <GroupForm
        noun="datumprikker"
        people={data.people}
        currentPersonId={data.currentPersonId}
        group={poll}
        isLocked={poll.locked}
        fixedIds={answeredIds}
        hint={answeredIds.size > 0 ? 'Wie iets heeft ingevuld, kun je niet weghalen.' : undefined}
        onSave={async (name, chosenIds, idsBefore, isRenamed) => {
          await updatePoll(pollId, isRenamed ? name : null, chosenIds, idsBefore)
          goBack()
        }}
      />
      <DeleteGroupButton
        group={poll}
        noun="datumprikker"
        isEmpty={answeredIds.size === 0}
        currentPersonId={data.currentPersonId}
        overview="/dates"
        steps={2}
        onDelete={() => deletePoll(pollId)}
      />
    </Page>
  )
}

import { useState } from 'react'
import { Navigate, useParams } from 'react-router'
import { formatDay } from '../../components/days'
import { ErrorText } from '../../components/ErrorText'
import { Page } from '../../components/Page'
import { useGoBack } from '../../components/useGoBack'
import { useStore } from '../../components/useStore'
import { deletePoll, deletePollDate, polls, setPollLocked, updatePoll } from '../../data/polls'
import { DeleteGroupButton } from '../groups/DeleteGroupButton'
import { GroupForm } from '../groups/GroupForm'
import { LockButton } from '../groups/LockButton'
import { canOpen } from '../groups/types'
import type { Poll } from './types'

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
      {poll.canManage && !poll.locked && <DeleteDates poll={poll} />}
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

/** Only for admins. */
function DeleteDates({ poll }: { poll: Poll }) {
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  async function remove(day: string, label: string) {
    if (!window.confirm(`${label} verwijderen, met alle antwoorden?`)) return
    setSaving(true)
    setError('')
    try {
      await deletePollDate(poll.id, day)
    } catch {
      setError('Dat is niet gelukt. Probeer het opnieuw.')
    }
    setSaving(false)
  }

  return (
    <>
      <h2>Datums verwijderen (admin)</h2>
      <ul className="list">
        {poll.dates.map(({ day }) => {
          const label = formatDay(day, { weekday: 'long', day: 'numeric', month: 'long' })
          return (
            <li key={day} className="list-row">
              <span>{label}</span>
              {poll.dates.length > 1 && (
                <button
                  className="text-link"
                  type="button"
                  aria-label={`${label} verwijderen`}
                  disabled={saving}
                  onClick={() => remove(day, label)}
                >
                  Verwijderen
                </button>
              )}
            </li>
          )
        })}
      </ul>
      <ErrorText text={error} />
    </>
  )
}

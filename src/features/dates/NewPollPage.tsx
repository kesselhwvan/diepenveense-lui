import { useState } from 'react'
import { useNavigate } from 'react-router'
import { Page } from '../../components/Page'
import { useStore } from '../../components/useStore'
import { addPoll, polls } from '../../data/polls'
import { GroupForm } from '../groups/GroupForm'
import { LockButton } from '../groups/LockButton'
import { tooManyText } from './AddDates'
import { ChooseDates, pendingText } from './ChooseDates'
import { mostChoices, type Choice } from './choices'

export function NewPollPage() {
  const navigate = useNavigate()
  const { data, failed } = useStore(polls)
  const [locked, setLocked] = useState(false)
  const [isPending, setIsPending] = useState(false)
  const [choices, setChoices] = useState<Choice[]>([])

  return (
    <Page
      title="Nieuwe datumprikker"
      back="/dates"
      action={<LockButton locked={locked} onLock={setLocked} />}
      loading={!data && !failed}
    >
      {failed && <p>Je vrienden konden niet worden geladen.</p>}
      {data && (
        <GroupForm
          noun="datumprikker"
          people={data.people}
          currentPersonId={data.currentPersonId}
          isAdmin={data.isAdmin}
          isLocked={locked}
          findMissing={() => {
            if (isPending) return pendingText
            if (choices.length === 0) return 'Kies minstens één datum.'
            return choices.length > mostChoices ? tooManyText : undefined
          }}
          onSave={async (name, memberIds) => {
            const pollId = await addPoll(name, choices, memberIds, locked)
            navigate(`/dates/${pollId}`, { replace: true })
          }}
        >
          <fieldset>
            <legend>Welke datums?</legend>
            <ChooseDates choices={choices} onChange={setChoices} onPending={setIsPending} />
          </fieldset>
        </GroupForm>
      )}
    </Page>
  )
}

import { useState } from 'react'
import { useNavigate } from 'react-router'
import { Calendar } from '../../components/Calendar'
import { Page } from '../../components/Page'
import { useStore } from '../../components/useStore'
import { addPoll, polls } from '../../data/polls'
import { GroupForm } from '../groups/GroupForm'
import { LockButton } from '../groups/LockButton'
import { toggleDay } from './polls'

export function NewPollPage() {
  const navigate = useNavigate()
  const { data, failed } = useStore(polls)
  const [locked, setLocked] = useState(false)
  const [days, setDays] = useState<string[]>([])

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
          findMissing={() => (days.length === 0 ? 'Kies minstens één datum.' : undefined)}
          onSave={async (name, memberIds) => {
            const pollId = await addPoll(name, days, memberIds, locked)
            navigate(`/dates/${pollId}`, { replace: true })
          }}
        >
          <fieldset>
            <legend>Welke datums?</legend>
            <Calendar selected={days} onPick={(day) => setDays(toggleDay(days, day))} />
          </fieldset>
        </GroupForm>
      )}
    </Page>
  )
}

import { useState } from 'react'
import { useNavigate } from 'react-router'
import { Page } from '../../components/Page'
import { useStore } from '../../components/useStore'
import { addPoll, polls } from '../../data/polls'
import { GroupForm } from '../groups/GroupForm'
import { Calendar } from './Calendar'

export function NewPollPage() {
  const navigate = useNavigate()
  const { data, failed } = useStore(polls)
  const [days, setDays] = useState<string[]>([])

  return (
    <Page title="Nieuwe datumprikker" back="/dates" loading={!data && !failed}>
      {failed && <p>Je vrienden konden niet worden geladen.</p>}
      {data && (
        <GroupForm
          noun="datumprikker"
          people={data.people}
          currentPersonId={data.currentPersonId}
          isAdmin={data.isAdmin}
          findMissing={() => (days.length === 0 ? 'Kies minstens één datum.' : undefined)}
          onSave={async (name, memberIds) => {
            const pollId = await addPoll(name, days, memberIds)
            navigate(`/dates/${pollId}`, { replace: true })
          }}
        >
          <fieldset>
            <legend>Welke datums?</legend>
            <Calendar selected={days} onChange={setDays} />
          </fieldset>
        </GroupForm>
      )}
    </Page>
  )
}

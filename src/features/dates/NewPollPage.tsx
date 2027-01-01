import { useState } from 'react'
import { useNavigate } from 'react-router'
import { today } from '../../components/days'
import { Page } from '../../components/Page'
import { useStore } from '../../components/useStore'
import { addPoll, polls } from '../../data/polls'
import { GroupForm } from '../groups/GroupForm'
import { LockButton } from '../groups/LockButton'
import { ChooseDates } from './ChooseDates'
import { chosen, mostChoices, nothingSelected } from './choices'

export function NewPollPage() {
  const navigate = useNavigate()
  const { data, failed } = useStore(polls)
  const [locked, setLocked] = useState(false)
  const [selection, setSelection] = useState(nothingSelected)
  const choices = chosen(selection, today())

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
            if (choices.length === 0) return 'Kies minstens één datum.'
            return choices.length > mostChoices
              ? `Kies hooguit ${mostChoices} datums.`
              : undefined
          }}
          onSave={async (name, memberIds) => {
            const pollId = await addPoll(name, choices, memberIds, locked)
            navigate(`/dates/${pollId}`, { replace: true })
          }}
        >
          <fieldset>
            <legend>Selecteer datums</legend>
            <ChooseDates selection={selection} onChange={setSelection} />
          </fieldset>
        </GroupForm>
      )}
    </Page>
  )
}

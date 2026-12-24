import { useState } from 'react'
import { ErrorText } from '../../components/ErrorText'
import { addPollDates, answerPoll } from '../../data/polls'
import { AddDates } from './AddDates'
import { PollDateRow } from './PollDateRow'
import { bestDays } from './polls'
import type { Person } from '../groups/types'
import type { Poll } from './types'

interface PollViewProps {
  poll: Poll
  currentPersonId: string
  /** An admin can correct the answers of these people. Empty for everyone else. */
  peopleToAnswerFor: Person[]
}

export function PollView({ poll, currentPersonId, peopleToAnswerFor }: PollViewProps) {
  const [chosenId, setPersonId] = useState(currentPersonId)
  // An admin who is not on the poll only answers for others.
  const canChoose = peopleToAnswerFor.some((person) => person.id === chosenId)
  const personId = canChoose ? chosenId : (peopleToAnswerFor[0]?.id ?? currentPersonId)
  const [error, setError] = useState('')
  const best = bestDays(poll.dates)

  /** Returns whether the change was saved. */
  async function change(save: Promise<void>): Promise<boolean> {
    setError('')
    try {
      await save
      return true
    } catch {
      setError('Opslaan is niet gelukt. Probeer het opnieuw.')
      return false
    }
  }

  return (
    <>
      {peopleToAnswerFor.length > 0 && (
        <label className="answer-for">
          Antwoorden van (admin)
          <select value={personId} onChange={(event) => setPersonId(event.target.value)}>
            {peopleToAnswerFor.map((person) => (
              <option key={person.id} value={person.id}>
                {person.name}
                {person.id === currentPersonId && ' (jij)'}
              </option>
            ))}
          </select>
        </label>
      )}
      <ul className="list">
        {poll.dates.map((date) => (
          <PollDateRow
            key={date.day}
            date={date}
            isBest={best.includes(date.day)}
            personId={personId}
            onAnswer={(available) => change(answerPoll(poll.id, date.day, personId, available))}
          />
        ))}
      </ul>
      <ErrorText text={error} />
      <AddDates
        taken={poll.dates.map((date) => date.day)}
        onAdd={(days) => change(addPollDates(poll.id, days))}
      />
    </>
  )
}

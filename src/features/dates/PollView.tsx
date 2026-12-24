import { useState } from 'react'
import { addPollDates, answerPoll, answerPollFor, getPoll } from '../../data/polls'
import { AddDates } from './AddDates'
import { PollDateRow } from './PollDateRow'
import { bestDays } from './polls'
import type { Person } from '../expenses/types'
import type { Poll } from './types'

interface PollViewProps {
  loadedPoll: Poll
  currentPersonId: string
  /** An admin can correct the answers of these people. Empty for everyone else. */
  peopleToAnswerFor: Person[]
}

export function PollView({ loadedPoll, currentPersonId, peopleToAnswerFor }: PollViewProps) {
  const [poll, setPoll] = useState(loadedPoll)
  const [personId, setPersonId] = useState(currentPersonId)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const best = bestDays(poll.dates)

  /** Saves a change and shows the poll as it is now, including others' answers. */
  async function change(save: () => Promise<void>): Promise<boolean> {
    setSaving(true)
    setError('')
    try {
      await save()
      setPoll((await getPoll(poll.id)) ?? poll)
      return true
    } catch {
      setError('Opslaan is niet gelukt. Probeer het opnieuw.')
      return false
    } finally {
      setSaving(false)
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
            disabled={saving}
            onAnswer={(available) =>
              change(() =>
                personId === currentPersonId
                  ? answerPoll(poll.id, date.day, available)
                  : answerPollFor(poll.id, date.day, personId, available),
              )
            }
          />
        ))}
      </ul>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <AddDates
        taken={poll.dates.map((date) => date.day)}
        disabled={saving}
        onAdd={(days) => change(() => addPollDates(poll.id, days))}
      />
    </>
  )
}

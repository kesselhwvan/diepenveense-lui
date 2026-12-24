import { useState } from 'react'
import { addPollDates, answerPoll, getPoll } from '../../data/polls'
import { AddDates } from './AddDates'
import { PollDateRow } from './PollDateRow'
import { bestDays } from './polls'
import type { Poll } from './types'

interface PollViewProps {
  loadedPoll: Poll
  currentPersonId: string
}

export function PollView({ loadedPoll, currentPersonId }: PollViewProps) {
  const [poll, setPoll] = useState(loadedPoll)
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
      <ul className="list">
        {poll.dates.map((date) => (
          <PollDateRow
            key={date.day}
            date={date}
            isBest={best.includes(date.day)}
            currentPersonId={currentPersonId}
            disabled={saving}
            onAnswer={(available) => change(() => answerPoll(poll.id, date.day, available))}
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

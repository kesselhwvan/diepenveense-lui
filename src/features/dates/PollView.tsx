import { useState } from 'react'
import { formatShortDay } from '../../components/days'
import { ErrorText } from '../../components/ErrorText'
import { addPollDates, answerPoll } from '../../data/polls'
import { AddDates } from './AddDates'
import { PollDateRow } from './PollDateRow'
import { bestDays, countYes, progress } from './polls'
import type { Poll } from './types'

interface PollViewProps {
  poll: Poll
  /** Whose answers the buttons show and change. Empty for an admin who is not on the poll. */
  answererId?: string
}

export function PollView({ poll, answererId }: PollViewProps) {
  const [error, setError] = useState('')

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
      <Favorites poll={poll} />
      <Progress poll={poll} />
      <h2>Datums</h2>
      <ul className="list">
        {poll.dates.map((date) => (
          <PollDateRow
            key={date.day}
            date={date}
            answererId={answererId}
            onAnswer={(available) => change(answerPoll(poll.id, date.day, available))}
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

const mostFavorites = 3

/** The date that suits most people, or a few if these suit equally many. */
function Favorites({ poll }: { poll: Poll }) {
  const best = bestDays(poll.dates)
  if (best.length === 0) return null
  const favorites = poll.dates.filter((date) => best.includes(date.day))
  const others = favorites.length - mostFavorites

  return (
    <>
      <h2>Favoriet</h2>
      <ul className="list favorites">
        {favorites.slice(0, mostFavorites).map((date) => (
          <li key={date.day} className="list-row">
            <strong>{formatShortDay(date.day)}</strong>
            <span>
              {countYes(date)} van {poll.members.length} kunnen
            </span>
          </li>
        ))}
      </ul>
      {others > 0 && (
        <p>
          En nog {others} {others === 1 ? 'datum' : 'datums'} met evenveel keer ja.
        </p>
      )}
    </>
  )
}

/** How many people have answered every date, and who still has to. */
function Progress({ poll }: { poll: Poll }) {
  const { done, waiting } = progress(poll)
  const names = waiting.map(({ person, answered }) =>
    answered === 0 ? person.name : `${person.name} (${answered} van ${poll.dates.length})`,
  )

  return (
    <>
      <h2>
        Ingevuld: {done.length} van {poll.members.length}
      </h2>
      <p>{names.length === 0 ? 'Iedereen heeft alles ingevuld.' : `Nog niet: ${names.join(', ')}`}</p>
    </>
  )
}

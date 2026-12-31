import { useDeferredValue, useState } from 'react'
import { ActionButton } from '../../components/ActionButton'
import { formatShortDays } from '../../components/days'
import { pickPollDate } from '../../data/polls'
import { Counts } from './AnswerRow'
import { count, notDone, rank } from './polls'
import type { Answer, Poll, PollDate } from './types'

// More than fit on a screen. The others follow right after.
const drawnFirst = 10

interface FavoritesProps {
  poll: Poll
  canPick: boolean
}

/** All dates, the best one first. A tap shows who can come. */
export function Favorites({ poll, canPick }: FavoritesProps) {
  const ranked = rank(poll.dates)
  const drawn = useDeferredValue(Infinity, drawnFirst)
  // Stays on this date, also if it gets another place.
  const [openDay, setOpenDay] = useState(ranked[0]?.date.day)
  const waiting = notDone(poll).map(({ person, answered }) =>
    answered === 0 ? person.name : `${person.name} (${answered}/${poll.dates.length})`,
  )

  return (
    <>
      <p>
        {waiting.length === 0
          ? 'Iedereen heeft alles ingevuld.'
          : `Nog niet klaar: ${waiting.join(', ')}`}
      </p>
      <ol className="list ranking">
        {ranked.slice(0, drawn).map(({ date, place }) => {
          const isOpen = date.day === openDay
          const label = formatShortDays(date.day, date.days)
          return (
            <li key={date.day}>
              <button
                className="ranked-date"
                type="button"
                aria-expanded={isOpen}
                onClick={() => setOpenDay(isOpen ? undefined : date.day)}
              >
                <span
                  className={`place ${place === 1 && count(date, 'yes') > 0 ? 'best' : ''}`}
                >
                  {place}
                </span>
                <span className="ranked-date-text">
                  <strong>{label}</strong>
                  <Bar date={date} people={poll.members.length} />
                  <Counts date={date} />
                </span>
              </button>
              {isOpen && (
                <div className="ranked-date-details">
                  <WhoCan poll={poll} date={date} />
                  {canPick && (
                    <ActionButton
                      label="Deze datum prikken"
                      question={`${label} prikken? Iedereen krijgt hier een melding van.`}
                      action={() => pickPollDate(poll.id, date.day)}
                      errorText="De datum kon niet worden geprikt. Probeer het opnieuw."
                    />
                  )}
                </div>
              )}
            </li>
          )
        })}
      </ol>
    </>
  )
}

function Bar({ date, people }: { date: PollDate; people: number }) {
  return (
    <span className="answer-bar" aria-hidden="true">
      {(['yes', 'maybe', 'no'] as const).map((answer) => (
        <span
          key={answer}
          className={answer}
          style={{ width: `${(count(date, answer) / people) * 100}%` }}
        />
      ))}
    </span>
  )
}

/** Who can come to one date, who maybe and why, who not, and who has not said yet. */
export function WhoCan({ poll, date }: { poll: Poll; date: PollDate }) {
  const names = (answer: Answer) =>
    date.answers.filter((other) => other.answer === answer).map((other) => other.name)
  const silent = poll.members
    .filter((person) => !date.answers.some((answer) => answer.personId === person.id))
    .map((person) => person.name)
  const maybe = date.answers.filter((other) => other.answer === 'maybe')

  return (
    <ul className="who-can">
      {names('yes').length > 0 && <li className="yes">Ja: {names('yes').join(', ')}</li>}
      {maybe.map(({ personId, name, reason }) => (
        <li key={personId} className="maybe">
          Misschien: {name}
          {reason && <em> ({reason})</em>}
        </li>
      ))}
      {names('no').length > 0 && <li className="no">Nee: {names('no').join(', ')}</li>}
      {silent.length > 0 && <li>Nog niet ingevuld: {silent.join(', ')}</li>}
    </ul>
  )
}

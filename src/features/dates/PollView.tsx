import { useCallback, useDeferredValue, useState } from 'react'
import { ActionButton } from '../../components/ActionButton'
import { formatDay, formatShortDays } from '../../components/days'
import { ErrorText } from '../../components/ErrorText'
import { addPollDates, answerPoll, pickPollDate } from '../../data/polls'
import { AddDates } from './AddDates'
import { AnswerRow } from './AnswerRow'
import { WhoCan } from './Favorites'
import type { Answer, Poll, PollDate } from './types'

interface PollViewProps {
  poll: Poll
  /** Whose answers the buttons show and change. Empty for an admin who is not on the poll. */
  answererId?: string
}

// More than fit on a screen. The others follow right after.
const drawnFirst = 12
// In rem, as in app.css.
const rowHeight = 3.75

function useAnswer({ id }: Poll) {
  const [error, setError] = useState('')
  const answer = useCallback(
    async (day: string, given: Answer, reason: string | null) => {
      setError('')
      try {
        await answerPoll(id, day, given, reason)
      } catch {
        setError('Opslaan is niet gelukt. Probeer het opnieuw.')
      }
    },
    [id],
  )
  return { error, answer }
}

/** All dates in order, so nothing moves while someone answers. */
export function Answers({ poll, answererId }: PollViewProps) {
  const { error, answer } = useAnswer(poll)
  const open = poll.dates.filter(
    (date) => !date.answers.some((other) => other.personId === answererId),
  ).length
  const drawn = useDeferredValue(Infinity, drawnFirst)
  const dates = poll.dates.slice(0, drawn)
  const months = [...new Set(dates.map((date) => date.day.slice(0, 7)))]

  return (
    <>
      {answererId && (
        <p className="answered">
          {open === 0
            ? 'Je hebt alles ingevuld.'
            : `${poll.dates.length - open} van ${poll.dates.length} ingevuld`}
        </p>
      )}
      <ErrorText text={error} />
      {/* At once about as high as it will be, so the button below does not jump. */}
      <div className="all-dates" style={{ minHeight: `${poll.dates.length * rowHeight}rem` }}>
        {months.map((month) => (
          <section key={month}>
            <h2 className="small-heading">
              {formatDay(`${month}-01`, { month: 'long', year: 'numeric' })}
            </h2>
            <ul className="list">
              {dates
                .filter((date) => date.day.startsWith(month))
                .map((date) => (
                  <AnswerRow
                    key={date.day}
                    date={date}
                    answererId={answererId}
                    onAnswer={answer}
                  />
                ))}
            </ul>
          </section>
        ))}
      </div>
      <AddDates taken={poll.dates} onAdd={(choices) => addPollDates(poll.id, choices)} />
    </>
  )
}

interface PickedDateProps extends PollViewProps {
  date: PollDate
  canPick: boolean
}

/** The final date, and who comes. People can still change their answer. */
export function PickedDate({ poll, date, answererId, canPick }: PickedDateProps) {
  const { error, answer } = useAnswer(poll)
  const long = { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' } as const
  return (
    <>
      <div className="picked-date">
        <small>Geprikt</small>
        <strong>
          {date.days === 1 ? formatDay(date.day, long) : formatShortDays(date.day, date.days)}
        </strong>
      </div>
      <h2>Wie komt er?</h2>
      <WhoCan poll={poll} date={date} />
      {answererId && (
        <>
          <h2>Kun jij erbij zijn?</h2>
          <ul className="list">
            <AnswerRow
              date={date}
              answererId={answererId}
              onAnswer={answer}
            />
          </ul>
        </>
      )}
      <ErrorText text={error} />
      {canPick && (
        <ActionButton
          label="Toch een andere datum"
          look="secondary"
          question="Deze datum loslaten? Daarna kun je een andere prikken."
          action={() => pickPollDate(poll.id, null)}
          errorText="Dat is niet gelukt. Probeer het opnieuw."
        />
      )}
    </>
  )
}

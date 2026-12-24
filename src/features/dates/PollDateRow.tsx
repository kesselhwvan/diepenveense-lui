import { formatDay, formatShortDay } from '../../components/days'
import type { PollDate } from './types'

interface PollDateRowProps {
  date: PollDate
  /** Whose answer the buttons show and change. Without it, there are no buttons. */
  answererId?: string
  onAnswer: (available: boolean) => void
}

export function PollDateRow({ date, answererId, onAnswer }: PollDateRowProps) {
  const givenAnswer = date.answers.find((answer) => answer.personId === answererId)?.available
  const label = formatDay(date.day, { weekday: 'long', day: 'numeric', month: 'long' })

  return (
    <li className="poll-date">
      <div className="poll-date-text">
        <strong>{formatShortDay(date.day)}</strong>
        <Names label="Ja" date={date} available />
        <Names label="Nee" date={date} available={false} />
      </div>
      {answererId && (
        <div className="answer" role="group" aria-label={label}>
          <button type="button" aria-pressed={givenAnswer === true} onClick={() => onAnswer(true)}>
            Ja
          </button>
          <button
            type="button"
            aria-pressed={givenAnswer === false}
            onClick={() => onAnswer(false)}
          >
            Nee
          </button>
        </div>
      )}
    </li>
  )
}

function Names({ label, date, available }: { label: string; date: PollDate; available: boolean }) {
  const names = date.answers
    .filter((answer) => answer.available === available)
    .map((answer) => answer.name)
  if (names.length === 0) return null
  return (
    <small>
      {label} ({names.length}): {names.join(', ')}
    </small>
  )
}

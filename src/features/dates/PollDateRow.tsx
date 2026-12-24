import { formatDay } from '../../components/days'
import type { PollDate } from './types'

interface PollDateRowProps {
  date: PollDate
  /** Whether no other date suits more people. */
  isBest: boolean
  /** Whose answer the buttons show and change. */
  personId: string
  disabled: boolean
  onAnswer: (available: boolean) => void
}

export function PollDateRow({
  date,
  isBest,
  personId,
  disabled,
  onAnswer,
}: PollDateRowProps) {
  const givenAnswer = date.answers.find((answer) => answer.personId === personId)?.available
  const label = formatDay(date.day, { weekday: 'long', day: 'numeric', month: 'long' })

  return (
    <li className="poll-date">
      <div className="poll-date-text">
        <strong>{label}</strong>
        {isBest && <span className="badge">Meeste ja</span>}
        <Names label="Ja" date={date} available />
        <Names label="Nee" date={date} available={false} />
      </div>
      <div className="answer" role="group" aria-label={label}>
        <button
          type="button"
          aria-pressed={givenAnswer === true}
          disabled={disabled}
          onClick={() => onAnswer(true)}
        >
          Ja
        </button>
        <button
          type="button"
          aria-pressed={givenAnswer === false}
          disabled={disabled}
          onClick={() => onAnswer(false)}
        >
          Nee
        </button>
      </div>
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

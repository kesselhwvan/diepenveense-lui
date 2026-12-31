import { memo, useEffect, useEffectEvent, useRef, useState } from 'react'
import { formatDay, formatShortDays } from '../../components/days'
import { count } from './polls'
import type { Answer, PollDate } from './types'

const answers: { answer: Answer; name: string; path: string }[] = [
  { answer: 'no', name: 'Nee', path: 'M6.5 6.5l11 11M17.5 6.5l-11 11' },
  { answer: 'maybe', name: 'Misschien', path: 'M8.5 9a3.5 3.5 0 1 1 5 3.2c-1 .5-1.5 1-1.5 2.3M12 18.5v.01' },
  { answer: 'yes', name: 'Ja', path: 'M5.5 12.5l4.5 4.5 9-10' },
]

interface AnswerRowProps {
  date: PollDate
  /** Whose answer the buttons show and change. Without it, there are no buttons. */
  answererId?: string
  /** Has to stay the same function, or every row is drawn again after a tap. */
  onAnswer: (day: string, answer: Answer, reason: string | null) => void
}

/** One date with no, maybe and yes. Every tap is saved at once. */
export const AnswerRow = memo(function AnswerRow({ date, answererId, onAnswer }: AnswerRowProps) {
  const given = date.answers.find((other) => other.personId === answererId)
  // The year is already above it.
  const label = formatShortDays(date.day, date.days, false)
  const spoken =
    date.days === 1
      ? formatDay(date.day, { weekday: 'long', day: 'numeric', month: 'long' })
      : label
  // A reason that is not saved yet.
  const typed = useRef<string>(undefined)

  function choose(answer: Answer) {
    if (answer === given?.answer) return
    // Without this, a reason that is saved later would bring back the maybe.
    typed.current = undefined
    onAnswer(date.day, answer, null)
  }

  function saveReason() {
    const reason = typed.current?.trim()
    typed.current = undefined
    if (reason !== undefined && reason !== (given?.reason ?? '')) onAnswer(date.day, 'maybe', reason || null)
  }

  const saveOnLeaving = useEffectEvent(saveReason)
  useEffect(() => () => saveOnLeaving(), [])

  return (
    <li>
      <div className="poll-date">
        <div className="poll-date-text">
          <strong>{label}</strong>
          <Counts date={date} />
        </div>
        {answererId && (
          <div className="answer" role="group" aria-label={spoken}>
            {answers.map(({ answer, name, path }) => (
              <button
                key={answer}
                type="button"
                className={answer}
                aria-label={name}
                aria-pressed={given?.answer === answer}
                onClick={() => choose(answer)}
              >
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d={path} />
                </svg>
              </button>
            ))}
          </div>
        )}
      </div>
      {given?.answer === 'maybe' && (
        <Reason
          label={`Reden voor ${label}`}
          saved={given.reason ?? ''}
          onType={(text) => (typed.current = text)}
          onSave={saveReason}
        />
      )}
    </li>
  )
})

/** Such as "2 ja · 1 misschien". */
export function Counts({ date }: { date: PollDate }) {
  const parts = [
    { answer: 'yes' as const, name: 'ja' },
    { answer: 'maybe' as const, name: 'misschien' },
    { answer: 'no' as const, name: 'nee' },
  ].filter(({ answer }) => count(date, answer) > 0)
  return (
    <small>
      {parts.length === 0 && 'Nog geen antwoorden'}
      {parts.map(({ answer, name }, index) => (
        <span key={answer}>
          {index > 0 && ' · '}
          <span className={`count-${answer}`}>
            {count(date, answer)} {name}
          </span>
        </span>
      ))}
    </small>
  )
}

const saveAfter = 800

interface ReasonProps {
  label: string
  saved: string
  onType: (text: string) => void
  onSave: () => void
}

/** Saves by itself, shortly after the last letter. */
function Reason({ label, saved, onType, onSave }: ReasonProps) {
  const [text, setText] = useState(saved)
  const save = useEffectEvent(onSave)

  useEffect(() => {
    const timer = window.setTimeout(() => save(), saveAfter)
    return () => window.clearTimeout(timer)
  }, [text])

  return (
    <input
      className="reason"
      aria-label={label}
      placeholder="Waar hangt het van af? (hoeft niet)"
      autoComplete="off"
      maxLength={200}
      value={text}
      onChange={(event) => {
        setText(event.target.value)
        onType(event.target.value)
      }}
      onBlur={onSave}
    />
  )
}

import { formatPercent, parsePercent, percentsFromTimes, wholePercent } from './percent'
import { TimesStepper } from './TimesStepper'
import type { Person } from '../groups/types'
import type { ExpenseDraft } from './useExpenseDraft'

interface ShareFieldsProps {
  members: Person[]
  draft: ExpenseDraft
  onChange: (changed: Partial<ExpenseDraft>) => void
}

/** Divides an expense: by how many times each person counts, or by percentage. */
export function ShareFields({ members, draft, onChange }: ShareFieldsProps) {
  const { times, inPercent, percents } = draft

  const memberIds = members.map((member) => member.id)

  // Both ways of dividing, because the reset clears both.
  const isEmpty = memberIds.every((id) => !times[id] && !percents[id])

  function shareEqually() {
    const once = Object.fromEntries(memberIds.map((id) => [id, 1]))
    onChange(inPercent ? { percents: percentsFromTimes(memberIds, once) } : { times: once })
  }

  /** The percentages follow the parts, unless nothing changed there since the last time. */
  function switchToPercent() {
    const from = draft.percentsFrom
    const isSame = from && memberIds.every((id) => (from[id] ?? 0) === (times[id] ?? 0))
    onChange({
      inPercent: true,
      ...(!isSame && { percents: percentsFromTimes(memberIds, times), percentsFrom: times }),
    })
  }

  return (
    <fieldset>
      <legend>Verdeeld over</legend>
      <div className="share-tools">
        <div className="switch" role="group" aria-label="Manier van verdelen">
          <button
            type="button"
            aria-label="In delen"
            aria-pressed={!inPercent}
            onClick={() => onChange({ inPercent: false })}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="12" cy="12" r="9" />
              <path d="M12 3v18M3 12h18" />
              <path d="M12 12V3a9 9 0 0 1 9 9z" fill="currentColor" />
            </svg>
          </button>
          <button
            type="button"
            aria-label="In procenten"
            aria-pressed={inPercent}
            onClick={switchToPercent}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="7" cy="7" r="3" />
              <circle cx="17" cy="17" r="3" />
              <path d="M18.5 5.5l-13 13" />
            </svg>
          </button>
        </div>
        <button
          className="square-button"
          type="button"
          aria-label="Alles op 0"
          disabled={isEmpty}
          onClick={() => onChange({ times: {}, percents: {}, percentsFrom: {} })}
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M4 4v5h5" />
            <path d="M4.6 9a8 8 0 1 1-.6 4.5" />
          </svg>
        </button>
        <button className="button secondary" type="button" onClick={shareEqually}>
          Iedereen 1 keer
        </button>
      </div>
      {inPercent && <PercentLeft left={percentLeft(members, percents)} />}
      {members.map((member) =>
        inPercent ? (
          <label key={member.id} className="percent-row">
            <span>{member.name}</span>
            <input
              inputMode="decimal"
              autoComplete="off"
              placeholder="0"
              value={percents[member.id] ?? ''}
              onFocus={(event) => event.target.select()}
              onChange={(event) =>
                onChange({ percents: { ...percents, [member.id]: event.target.value } })
              }
            />
            <span aria-hidden="true">%</span>
          </label>
        ) : (
          <TimesStepper
            key={member.id}
            name={member.name}
            times={times[member.id] ?? 0}
            onChange={(changed) => onChange({ times: { ...times, [member.id]: changed } })}
          />
        ),
      )}
    </fieldset>
  )
}

/** Counts down to zero while the percentages are filled in. */
function PercentLeft({ left }: { left: number }) {
  const look = left === 0 ? 'positive' : left < 0 ? 'negative' : ''
  return (
    <p className={`percent-left ${look}`} role="status">
      <span>{left < 0 ? 'Te veel verdeeld' : 'Nog te verdelen'}</span>
      <strong>{formatPercent(Math.abs(left))}</strong>
    </p>
  )
}

/** Hundredths of a percent that are still left, or below zero if there are too many. */
export function percentLeft(members: Person[], percents: Record<string, string>): number {
  return members.reduce(
    (left, member) => left - (parsePercent(percents[member.id] ?? '') ?? 0),
    wholePercent,
  )
}

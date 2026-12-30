import { useEffect, useEffectEvent, useState } from 'react'
import { Calendar } from '../../components/Calendar'
import { DateField } from '../../components/DateField'
import { addDays, formatDay, formatShortDays, toDay, today } from '../../components/days'
import {
  addChoices,
  daysOf,
  hasAll,
  quickPatterns,
  removeChoices,
  repeat,
  toggleDay,
  weekdays,
  weekends,
  type Choice,
  type Frequency,
  type Pattern,
} from './choices'

interface ChooseDatesProps {
  choices: Choice[]
  /** What is in the poll already. */
  taken?: Choice[]
  onChange: (choices: Choice[]) => void
  /** Tells whether dates are found that are not chosen yet, so nobody forgets them. */
  onPending: (isPending: boolean) => void
}

export const pendingText = 'Tik eerst op Kiezen of Annuleren bij Herhalen.'

/**
 * A calendar to tap single days in, or with one tap every Friday or weekend of
 * that month. Below it, the same for a longer time.
 */
export function ChooseDates({ choices, taken = [], onChange, onPending }: ChooseDatesProps) {
  const [isRepeating, setIsRepeating] = useState(false)
  const isFree = ({ day }: Choice) => day >= today() && !taken.some((other) => other.day === day)

  /** Adds these, or takes them out if they are all there. */
  function toggle(wanted: Choice[]) {
    onChange(hasAll(choices, wanted) ? removeChoices(choices, wanted) : addChoices(choices, wanted))
  }

  return (
    <div className="choose-dates">
      <Calendar
        selected={choices.flatMap(daysOf)}
        joined={choices.flatMap((choice) => daysOf(choice).slice(0, -1))}
        taken={taken.flatMap(daysOf)}
        onPick={(day) => onChange(toggleDay(choices, day))}
        onPickWeekday={(days) => toggle(days.map((day) => ({ day, days: 1 })).filter(isFree))}
        footer={(first, last) => (
          <>
            <p>Snel kiezen in {formatDay(first, { month: 'long' })}</p>
            <div className="chips">
              {quickPatterns.map((pattern) => {
                const wanted = repeat([pattern], 'week', first, last).filter(isFree)
                return (
                  <button
                    key={pattern.name}
                    type="button"
                    aria-pressed={hasAll(choices, wanted)}
                    disabled={wanted.length === 0}
                    onClick={() => toggle(wanted)}
                  >
                    {pattern.name}
                  </button>
                )
              })}
            </div>
          </>
        )}
      />
      {isRepeating ? (
        <Repeat
          isFree={isFree}
          onPending={onPending}
          onAdd={(added) => {
            onChange(addChoices(choices, added))
            setIsRepeating(false)
          }}
          onCancel={() => setIsRepeating(false)}
        />
      ) : (
        <button className="button secondary" type="button" onClick={() => setIsRepeating(true)}>
          Herhalen
        </button>
      )}
      {choices.length > 0 && (
        <div className="chosen">
          <div>
            <strong>
              {choices.length} {choices.length === 1 ? 'datum' : 'datums'} gekozen
            </strong>
            <button className="text-link" type="button" onClick={() => onChange([])}>
              Alles wissen
            </button>
          </div>
          <Chips choices={choices} onRemove={(choice) => onChange(removeChoices(choices, [choice]))} />
        </div>
      )}
    </div>
  )
}

function Chips({ choices, onRemove }: { choices: Choice[]; onRemove: (choice: Choice) => void }) {
  return (
    <div className="chips">
      {choices.map((choice) => {
        const label = formatShortDays(choice.day, choice.days)
        return (
          <button
            key={choice.day}
            type="button"
            aria-label={`${label} weghalen`}
            onClick={() => onRemove(choice)}
          >
            {label} <span aria-hidden="true">✕</span>
          </button>
        )
      })}
    </div>
  )
}

const frequencies: { frequency: Frequency; name: string }[] = [
  { frequency: 'week', name: 'Elke week' },
  { frequency: 'twoWeeks', name: 'Om de week' },
  { frequency: 'month', name: 'Elke maand' },
]

interface RepeatProps {
  isFree: (choice: Choice) => boolean
  onPending: (isPending: boolean) => void
  onAdd: (choices: Choice[]) => void
  onCancel: () => void
}

/** Such as every weekend in July, or every other Friday until May. */
function Repeat({ isFree, onPending, onAdd, onCancel }: RepeatProps) {
  const [patterns, setPatterns] = useState<Pattern[]>([])
  const [frequency, setFrequency] = useState<Frequency>('week')
  const [from, setFrom] = useState(today)
  const [to, setTo] = useState(() => addDays(today(), 90))
  const [removed, setRemoved] = useState<Choice[]>([])
  const found = removeChoices(repeat(patterns, frequency, from, to).filter(isFree), removed)

  const tellPending = useEffectEvent(onPending)
  const isPending = found.length > 0
  useEffect(() => {
    tellPending(isPending)
    return () => tellPending(false)
  }, [isPending])

  /** Only one pattern can start on each weekday. */
  function togglePattern(pattern: Pattern) {
    const others = patterns.filter((other) => other.weekday !== pattern.weekday)
    setPatterns(patterns.includes(pattern) ? others : [...others, pattern])
    setRemoved([])
  }

  const patternButton = (pattern: Pattern) => (
    <button
      key={pattern.name}
      type="button"
      aria-pressed={patterns.includes(pattern)}
      onClick={() => togglePattern(pattern)}
    >
      {pattern.name}
    </button>
  )

  return (
    <section className="repeat" aria-label="Herhalen">
      <p>Welke dagen?</p>
      <div className="weekdays">{weekdays.map(patternButton)}</div>
      <div className="chips">{weekends.map(patternButton)}</div>
      <p>Hoe vaak?</p>
      <div className="answer frequency">
        {frequencies.map((other) => (
          <button
            key={other.frequency}
            type="button"
            aria-pressed={other.frequency === frequency}
            onClick={() => {
              setFrequency(other.frequency)
              setRemoved([])
            }}
          >
            {other.name}
          </button>
        ))}
      </div>
      <p>Wanneer?</p>
      <div className="months">
        {nextMonths().map(({ first, last }) => (
          <button
            key={first}
            type="button"
            aria-pressed={from === first && to === last}
            aria-label={formatDay(first, { month: 'long', year: 'numeric' })}
            onClick={() => {
              setFrom(first)
              setTo(last)
            }}
          >
            {formatDay(first, { month: 'short' })}
          </button>
        ))}
      </div>
      <div className="from-to">
        <DateField label="Van" value={from} onChange={(day) => {
          setFrom(day)
          if (day > to) setTo(day)
        }} />
        <DateField label="Tot en met" value={to} onChange={(day) => {
          setTo(day)
          if (day < from) setFrom(day)
        }} />
      </div>
      {patterns.length > 0 && (
        <>
          <p>
            {found.length === 0
              ? 'Hier vallen geen nieuwe datums in.'
              : `Dit ${found.length === 1 ? 'wordt 1 datum' : `worden ${found.length} datums`}`}
          </p>
          <Chips choices={found} onRemove={(choice) => setRemoved([...removed, choice])} />
        </>
      )}
      <div className="two-buttons">
        <button className="button secondary" type="button" onClick={onCancel}>
          Annuleren
        </button>
        <button
          className="button"
          type="button"
          disabled={found.length === 0}
          onClick={() => onAdd(found)}
        >
          Kiezen
        </button>
      </div>
    </section>
  )
}

/** This month, from today on, and the eleven after it. */
function nextMonths(): { first: string; last: string }[] {
  const now = new Date()
  return Array.from({ length: 12 }, (_, index) => {
    const month = new Date(now.getFullYear(), now.getMonth() + index, 1)
    const first = toDay(month.getFullYear(), month.getMonth(), 1)
    const end = new Date(month.getFullYear(), month.getMonth() + 1, 0)
    return {
      first: index === 0 ? today() : first,
      last: toDay(end.getFullYear(), end.getMonth(), end.getDate()),
    }
  })
}

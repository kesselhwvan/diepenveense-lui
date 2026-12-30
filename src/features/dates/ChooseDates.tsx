import { Calendar } from '../../components/Calendar'
import { DateField } from '../../components/DateField'
import { addDays, formatDay, toDay, today } from '../../components/days'
import {
  chosen,
  daysOf,
  nothingSelected,
  periodOf,
  toggleDay,
  toggleMonth,
  togglePattern,
  weekdays,
  weekends,
  type Choice,
  type Frequency,
  type Pattern,
  type Period,
  type Selection,
} from './choices'

const frequencies: { frequency: Frequency; name: string }[] = [
  { frequency: 'week', name: 'Elke week' },
  { frequency: 'twoWeeks', name: 'Om de week' },
  { frequency: 'month', name: 'Elke maand' },
]

interface ChooseDatesProps {
  selection: Selection
  /** What is in the poll already. */
  taken?: Choice[]
  onChange: (selection: Selection) => void
}

/**
 * Which days, how often and when, such as every weekend in March and April. The
 * calendar below it shows the result, in which single days can still be changed.
 */
export function ChooseDates({ selection, taken = [], onChange }: ChooseDatesProps) {
  const { patterns, frequency, months, period } = selection
  const choices = chosen(selection, taken, today())
  const shownPeriod = periodOf(selection)
  const start = shownPeriod && shownPeriod.from > today() ? shownPeriod.from : today()
  const change = (changed: Partial<Selection>) => onChange({ ...selection, ...changed })

  const patternButton = (pattern: Pattern) => (
    <button
      key={pattern.name}
      type="button"
      aria-pressed={patterns.includes(pattern)}
      onClick={() => onChange(togglePattern(selection, pattern))}
    >
      {pattern.name}
    </button>
  )

  return (
    <div className="choose-dates">
      <h3>Welke dagen?</h3>
      <div className="weekdays">{weekdays.map(patternButton)}</div>
      <div className="chips">{weekends.map(patternButton)}</div>

      <h3>Hoe vaak?</h3>
      <div className="answer frequency">
        {frequencies.map((other) => (
          <button
            key={other.frequency}
            type="button"
            aria-pressed={other.frequency === frequency}
            onClick={() => change({ frequency: other.frequency })}
          >
            {other.name}
          </button>
        ))}
      </div>

      <h3>Wanneer?</h3>
      <div className="months">
        {nextMonths().map((month) => (
          <button
            key={month}
            type="button"
            aria-pressed={!period && months.includes(month)}
            aria-label={formatDay(`${month}-01`, { month: 'long', year: 'numeric' })}
            onClick={() => onChange(toggleMonth(selection, month))}
          >
            {formatDay(`${month}-01`, { month: 'short' })}
          </button>
        ))}
      </div>
      {period ? (
        <FromTo period={period} onChange={(changed) => change({ period: changed })} />
      ) : (
        <button
          className="text-link"
          type="button"
          onClick={() =>
            change({ period: { from: start, to: shownPeriod?.to ?? addDays(today(), 90) }, months: [] })
          }
        >
          Of kies zelf van en tot
        </button>
      )}

      <div className="chosen">
        <div>
          <strong role="status">{describe(selection, choices.length)}</strong>
          {selection !== nothingSelected && (
            <button className="text-link" type="button" onClick={() => onChange(nothingSelected)}>
              Alles wissen
            </button>
          )}
        </div>
        <small>Tik op een dag om die aan of uit te zetten.</small>
      </div>
      <Calendar
        // Goes to the first month that is chosen above.
        key={start.slice(0, 7)}
        start={start}
        selected={choices.flatMap(daysOf)}
        joined={choices.flatMap((choice) => daysOf(choice).slice(0, -1))}
        taken={taken.flatMap(daysOf)}
        onPick={(day) => onChange(toggleDay(selection, taken, day, today()))}
      />
    </div>
  )
}

function describe(selection: Selection, count: number): string {
  if (count > 0) return `${count} ${count === 1 ? 'datum' : 'datums'} gekozen`
  const hasPeriod = periodOf(selection) !== null
  if (selection.patterns.length > 0 && !hasPeriod) return 'Kies nog wanneer'
  if (selection.patterns.length === 0 && hasPeriod) return 'Kies nog welke dagen'
  return 'Nog geen datums gekozen'
}

function FromTo({ period, onChange }: { period: Period; onChange: (period: Period) => void }) {
  const { from, to } = period
  return (
    <div className="from-to">
      <DateField
        label="Van"
        value={from}
        onChange={(day) => onChange({ from: day, to: day > to ? day : to })}
      />
      <DateField
        label="Tot en met"
        value={to}
        onChange={(day) => onChange({ from: day < from ? day : from, to: day })}
      />
    </div>
  )
}

/** This month and the eleven after it. */
function nextMonths(): string[] {
  const now = new Date()
  return Array.from({ length: 12 }, (_, index) => {
    const month = new Date(now.getFullYear(), now.getMonth() + index, 1)
    return toDay(month.getFullYear(), month.getMonth(), 1).slice(0, 7)
  })
}

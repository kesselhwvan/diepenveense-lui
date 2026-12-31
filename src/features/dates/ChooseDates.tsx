import { useState } from 'react'
import { Calendar } from '../../components/Calendar'
import { DateField } from '../../components/DateField'
import { addDays, formatDay, today } from '../../components/days'
import { Switch } from '../../components/Switch'
import {
  chosen,
  daysOf,
  firstYear,
  haveNeighbors,
  isOver,
  monthsOf,
  nothingSelected,
  periodOf,
  toggleDay,
  toggleMonth,
  toggleWeekday,
  weekdays,
  type Choice,
  type Frequency,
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
  const { frequency, months, period } = selection
  const choices = chosen(selection, taken, today())
  const shownPeriod = periodOf(selection)
  const start = shownPeriod && shownPeriod.from > today() ? shownPeriod.from : today()
  // The year of the months, until someone chooses another one.
  const [chosenYear, setChosenYear] = useState<number>()
  const year = chosenYear ?? firstYear(selection, today())
  const usedMonths = months.filter((month) => !isOver(selection, month, today())).sort()
  const change = (changed: Partial<Selection>) => onChange({ ...selection, ...changed })

  return (
    <div className="choose-dates">
      <h3>Dag(en)</h3>
      <div className="weekdays">
        {weekdays.map((name, weekday) => (
          <button
            key={name}
            type="button"
            aria-pressed={selection.weekdays.includes(weekday)}
            onClick={() => onChange(toggleWeekday(selection, weekday))}
          >
            {name}
          </button>
        ))}
      </div>
      {haveNeighbors(selection.weekdays) && (
        <label className="together">
          Samen als 1 keuze
          <Switch
            isOn={selection.areTogether}
            onChange={(areTogether) => change({ areTogether })}
          />
        </label>
      )}

      <h3>Herhaling</h3>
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

      <div className="months-header">
        <h3>Maand(en)</h3>
        <h3>Jaar</h3>
        <button
          type="button"
          aria-label="Jaar eerder"
          disabled={year <= Number(today().slice(0, 4))}
          onClick={() => setChosenYear(year - 1)}
        >
          ‹
        </button>
        <strong>{year}</strong>
        <button type="button" aria-label="Jaar later" onClick={() => setChosenYear(year + 1)}>
          ›
        </button>
      </div>
      <div className="months">
        {monthsOf(year).map((month) => {
          const isPast = month < today().slice(0, 7)
          const isUseless = isPast || isOver(selection, month, today())
          return (
            <button
              key={month}
              type="button"
              className={isPast ? 'past' : undefined}
              disabled={isUseless}
              aria-pressed={!period && !isUseless && months.includes(month)}
              aria-label={formatDay(`${month}-01`, { month: 'long', year: 'numeric' })}
              onClick={() => {
                // Stays on this year, also if other days are chosen after.
                setChosenYear(year)
                onChange(toggleMonth(selection, month))
              }}
            >
              {formatDay(`${month}-01`, { month: 'short' })}
            </button>
          )
        })}
      </div>
      {usedMonths.some((month) => !month.startsWith(String(year))) && (
        <small className="used-months">
          Gekozen:{' '}
          {usedMonths
            .map((month) => formatDay(`${month}-01`, { month: 'short', year: 'numeric' }))
            .join(', ')}
        </small>
      )}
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
            <button className="text-link" type="button" onClick={() => {
                setChosenYear(undefined)
                onChange(nothingSelected)
              }}>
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
  if (selection.weekdays.length > 0 && !hasPeriod) return 'Kies nog een maand'
  if (selection.weekdays.length === 0 && hasPeriod) return 'Kies nog een dag'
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

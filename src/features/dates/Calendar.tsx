import { useState } from 'react'
import { formatDay, toDay, today } from '../../components/days'
import { daysInMonth } from './month'

interface CalendarProps {
  selected: string[]
  /** Days that are already in the poll. */
  taken?: string[]
  onChange: (selected: string[]) => void
}

const weekdays = ['ma', 'di', 'wo', 'do', 'vr', 'za', 'zo']

/** A month in which the user taps one or more days. Past days cannot be chosen. */
export function Calendar({ selected, taken = [], onChange }: CalendarProps) {
  const now = new Date()
  // Counts on past December, which Date understands.
  const [monthsAhead, setMonthsAhead] = useState(0)
  const first = new Date(now.getFullYear(), now.getMonth() + monthsAhead, 1)
  const year = first.getFullYear()
  const month = first.getMonth()

  function toggle(day: string) {
    onChange(
      selected.includes(day) ? selected.filter((other) => other !== day) : [...selected, day].sort(),
    )
  }

  return (
    <div className="calendar">
      <div className="calendar-header">
        <button
          type="button"
          aria-label="Vorige maand"
          disabled={monthsAhead === 0}
          onClick={() => setMonthsAhead(monthsAhead - 1)}
        >
          ‹
        </button>
        <strong aria-live="polite">
          {formatDay(toDay(year, month, 1), { month: 'long', year: 'numeric' })}
        </strong>
        <button
          type="button"
          aria-label="Volgende maand"
          onClick={() => setMonthsAhead(monthsAhead + 1)}
        >
          ›
        </button>
      </div>
      <div className="calendar-grid">
        {weekdays.map((weekday) => (
          <small key={weekday}>{weekday}</small>
        ))}
        {daysInMonth(year, month).map((day, index) =>
          day === null ? (
            <span key={index} />
          ) : (
            <button
              key={day}
              type="button"
              aria-label={formatDay(day, { day: 'numeric', month: 'long', year: 'numeric' })}
              aria-pressed={selected.includes(day)}
              className={taken.includes(day) ? 'taken' : undefined}
              disabled={day < today() || taken.includes(day)}
              onClick={() => toggle(day)}
            >
              {Number(day.slice(-2))}
            </button>
          ),
        )}
      </div>
    </div>
  )
}

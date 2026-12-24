import { useState, type ReactNode } from 'react'
import { formatDay, toDay, today } from '../../components/days'
import { daysInMonth } from './month'

interface CalendarProps {
  selected: string[]
  /** Days that are already in the poll. */
  taken?: string[]
  onChange: (selected: string[]) => void
}

const weekdays = ['ma', 'di', 'wo', 'do', 'vr', 'za', 'zo']
const yearsPerPage = 12

/**
 * A month in which the user taps one or more days. Tapping the title zooms out
 * to the months of the year and then to the years. The past cannot be chosen.
 */
export function Calendar({ selected, taken = [], onChange }: CalendarProps) {
  const now = new Date()
  const thisYear = now.getFullYear()
  const thisMonth = now.getMonth()
  const [view, setView] = useState<'days' | 'months' | 'years'>('days')
  const [{ year, month }, setShown] = useState({ year: thisYear, month: thisMonth })

  /** Months past December and before January count on into the other year. */
  function show(newYear: number, newMonth: number) {
    const first = new Date(newYear, newMonth, 1)
    // The first year begins at the current month.
    const isPast = first < new Date(thisYear, thisMonth, 1)
    setShown(
      isPast
        ? { year: thisYear, month: thisMonth }
        : { year: first.getFullYear(), month: first.getMonth() },
    )
  }

  function toggle(day: string) {
    onChange(
      selected.includes(day) ? selected.filter((other) => other !== day) : [...selected, day].sort(),
    )
  }

  if (view === 'years') {
    // The current year is always at the top left of the first page.
    const firstYear = year - ((year - thisYear) % yearsPerPage)
    return (
      <div className="calendar">
        <Header
          title={`${firstYear} – ${firstYear + yearsPerPage - 1}`}
          unit="jaren"
          canGoBack={firstYear > thisYear}
          onMove={(step) => show(firstYear + step * yearsPerPage, month)}
        />
        <Choices>
          {Array.from({ length: yearsPerPage }, (_, index) => firstYear + index).map((choice) => (
            <button
              key={choice}
              type="button"
              aria-pressed={choice === year}
              onClick={() => {
                show(choice, month)
                setView('months')
              }}
            >
              {choice}
            </button>
          ))}
        </Choices>
      </div>
    )
  }

  if (view === 'months') {
    return (
      <div className="calendar">
        <Header
          title={String(year)}
          unit="jaar"
          canGoBack={year > thisYear}
          onMove={(step) => show(year + step, month)}
          onZoomOut={() => setView('years')}
        />
        <Choices>
          {Array.from({ length: 12 }, (_, index) => (
            <button
              key={index}
              type="button"
              aria-pressed={index === month}
              disabled={year === thisYear && index < thisMonth}
              onClick={() => {
                show(year, index)
                setView('days')
              }}
            >
              {formatDay(toDay(year, index, 1), { month: 'long' })}
            </button>
          ))}
        </Choices>
      </div>
    )
  }

  return (
    <div className="calendar">
      <Header
        title={formatDay(toDay(year, month, 1), { month: 'long', year: 'numeric' })}
        unit="maand"
        canGoBack={year > thisYear || month > thisMonth}
        onMove={(step) => show(year, month + step)}
        onZoomOut={() => setView('months')}
      />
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

interface HeaderProps {
  title: string
  /** What the arrows move by, such as "maand". */
  unit: 'maand' | 'jaar' | 'jaren'
  canGoBack: boolean
  onMove: (step: 1 | -1) => void
  onZoomOut?: () => void
}

function Header({ title, unit, canGoBack, onMove, onZoomOut }: HeaderProps) {
  return (
    <div className="calendar-header">
      <button
        type="button"
        aria-label={unit === 'jaar' ? 'Vorig jaar' : `Vorige ${unit}`}
        disabled={!canGoBack}
        onClick={() => onMove(-1)}
      >
        ‹
      </button>
      {onZoomOut ? (
        <button className="calendar-title" type="button" onClick={onZoomOut}>
          {title}
        </button>
      ) : (
        <strong>{title}</strong>
      )}
      <button
        type="button"
        aria-label={unit === 'jaar' ? 'Volgend jaar' : `Volgende ${unit}`}
        onClick={() => onMove(1)}
      >
        ›
      </button>
    </div>
  )
}

function Choices({ children }: { children: ReactNode }) {
  return <div className="calendar-choices">{children}</div>
}

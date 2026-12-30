import { useState, type ReactNode } from 'react'
import { formatDay, toDay, today } from './days'
import { daysInMonth } from './month'

interface CalendarProps {
  selected: string[]
  /** Days that cannot be chosen, because they already have been. */
  taken?: string[]
  /** The day whose month is shown first. Leave out for today. */
  start?: string
  allowPast?: boolean
  /** Days that belong together with the next one. */
  joined?: string[]
  onPick: (day: string) => void
  /** Makes the weekdays buttons too. Gets all such days of the month, also those in the past. */
  onPickWeekday?: (days: string[]) => void
  /** Below the days. Gets the first and the last day of the month. */
  footer?: (first: string, last: string) => ReactNode
}

const weekdays = ['ma', 'di', 'wo', 'do', 'vr', 'za', 'zo']
const yearsPerPage = 12

/**
 * A month in which the user taps a day. Tapping the title zooms out to the
 * months of the year and then to the years.
 */
export function Calendar({
  selected,
  taken = [],
  start = today(),
  allowPast = false,
  joined = [],
  onPick,
  onPickWeekday,
  footer,
}: CalendarProps) {
  const now = new Date()
  const thisYear = now.getFullYear()
  const thisMonth = now.getMonth()
  const [view, setView] = useState<'days' | 'months' | 'years'>('days')
  const [{ year, month }, setShown] = useState({
    year: Number(start.slice(0, 4)),
    month: Number(start.slice(5, 7)) - 1,
  })

  /** Months past December and before January count on into the other year. */
  function show(newYear: number, newMonth: number) {
    const first = new Date(newYear, newMonth, 1)
    // The first year begins at the current month.
    const isPast = !allowPast && first < new Date(thisYear, thisMonth, 1)
    setShown(
      isPast
        ? { year: thisYear, month: thisMonth }
        : { year: first.getFullYear(), month: first.getMonth() },
    )
  }

  if (view === 'years') {
    // The current year is at the top left of its page.
    const page = Math.floor((year - thisYear) / yearsPerPage)
    const firstYear = thisYear + page * yearsPerPage
    return (
      <div className="calendar">
        <Header
          title={`${firstYear} – ${firstYear + yearsPerPage - 1}`}
          unit="jaren"
          canGoBack={allowPast || firstYear > thisYear}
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
          canGoBack={allowPast || year > thisYear}
          onMove={(step) => show(year + step, month)}
          onZoomOut={() => setView('years')}
        />
        <Choices>
          {Array.from({ length: 12 }, (_, index) => (
            <button
              key={index}
              type="button"
              aria-pressed={index === month}
              disabled={!allowPast && year === thisYear && index < thisMonth}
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

  const days = daysInMonth(year, month)

  return (
    <div className="calendar">
      <Header
        title={formatDay(toDay(year, month, 1), { month: 'long', year: 'numeric' })}
        unit="maand"
        canGoBack={allowPast || year > thisYear || month > thisMonth}
        onMove={(step) => show(year, month + step)}
        onZoomOut={() => setView('months')}
      />
      <div className="calendar-grid">
        {weekdays.map((weekday, index) =>
          onPickWeekday ? (
            <button
              key={weekday}
              className="weekday"
              type="button"
              aria-label={`Elke ${weekday}`}
              onClick={() =>
                onPickWeekday(days.filter((day, place) => day !== null && place % 7 === index) as string[])
              }
            >
              {weekday}
            </button>
          ) : (
            <small key={weekday}>{weekday}</small>
          ),
        )}
        {days.map((day, index) =>
          day === null ? (
            <span key={index} />
          ) : (
            <button
              key={day}
              type="button"
              aria-label={formatDay(day, { day: 'numeric', month: 'long', year: 'numeric' })}
              aria-pressed={selected.includes(day)}
              className={
                taken.includes(day) ? 'taken' : joined.includes(day) ? 'joined' : undefined
              }
              disabled={(!allowPast && day < today()) || taken.includes(day)}
              onClick={() => onPick(day)}
            >
              {Number(day.slice(-2))}
            </button>
          ),
        )}
      </div>
      {footer?.(toDay(year, month, 1), days.at(-1)!)}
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

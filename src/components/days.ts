// Days are text such as 2027-01-09, and dates made from them are in UTC, so time
// zones and summer time cannot shift them.

export function toDay(year: number, monthIndex: number, dayOfMonth: number): string {
  const month = String(monthIndex + 1).padStart(2, '0')
  return `${year}-${month}-${String(dayOfMonth).padStart(2, '0')}`
}

/** Today in the phone's own time zone. */
export function today(): string {
  const now = new Date()
  return toDay(now.getFullYear(), now.getMonth(), now.getDate())
}

// Making a formatter takes a hundred times longer than using it.
const formatters = new Map<string, Intl.DateTimeFormat>()

export function formatDay(day: string, options: Intl.DateTimeFormatOptions): string {
  const key = JSON.stringify(options)
  let formatter = formatters.get(key)
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('nl-NL', { ...options, timeZone: 'UTC' })
    formatters.set(key, formatter)
  }
  return formatter.format(new Date(day))
}

/** Short enough for a row, such as "za 9 jan", with the year if it is not this one. */
export function formatShortDay(day: string, withYear = day.slice(0, 4) !== today().slice(0, 4)): string {
  return formatDay(day, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: withYear ? 'numeric' : undefined,
  })
}

export function addDays(day: string, count: number): string {
  const date = new Date(day)
  date.setUTCDate(date.getUTCDate() + count)
  return date.toISOString().slice(0, 10)
}

/** One or more days in a row, such as "za 13 mrt" or "za 13 t/m zo 14 mrt". */
export function formatShortDays(day: string, count: number, withYear?: boolean): string {
  if (count === 1) return formatShortDay(day, withYear)
  const last = addDays(day, count - 1)
  const isSameMonth = day.slice(0, 7) === last.slice(0, 7)
  const first = isSameMonth
    ? formatDay(day, { weekday: 'short', day: 'numeric' })
    : formatDay(day, { weekday: 'short', day: 'numeric', month: 'short' })
  return `${first} t/m ${formatShortDay(last, withYear)}`
}

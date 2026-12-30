// Days are text such as 2027-01-09, so time zones cannot shift them.

export function toDay(year: number, monthIndex: number, dayOfMonth: number): string {
  const month = String(monthIndex + 1).padStart(2, '0')
  return `${year}-${month}-${String(dayOfMonth).padStart(2, '0')}`
}

/** Today in the phone's own time zone. */
export function today(): string {
  const now = new Date()
  return toDay(now.getFullYear(), now.getMonth(), now.getDate())
}

export function formatDay(day: string, options: Intl.DateTimeFormatOptions): string {
  return new Date(`${day}T00:00`).toLocaleDateString('nl-NL', options)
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
  const date = new Date(`${day}T00:00`)
  date.setDate(date.getDate() + count)
  return toDay(date.getFullYear(), date.getMonth(), date.getDate())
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

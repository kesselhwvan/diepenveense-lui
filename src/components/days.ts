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

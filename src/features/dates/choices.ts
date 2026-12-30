import { addDays } from '../../components/days'

/** Something to choose in a poll: one day, or more in a row, such as a weekend. */
export interface Choice {
  /** The first day, as YYYY-MM-DD. Each day can start only one choice. */
  day: string
  days: number
}

/** The database takes no more at once. */
export const mostChoices = 100

export interface Pattern {
  name: string
  /** The weekday it starts on, with Monday as 0. */
  weekday: number
  days: number
}

const weekday = (name: string, index: number): Pattern => ({ name, weekday: index, days: 1 })

export const weekdays = ['ma', 'di', 'wo', 'do', 'vr', 'za', 'zo'].map(weekday)

export const weekends: Pattern[] = [
  { name: 'Weekenden', weekday: 5, days: 2 },
  { name: 'Lang weekend (vrijdag)', weekday: 4, days: 3 },
  { name: 'Lang weekend (maandag)', weekday: 5, days: 3 },
]

/** For one tap in the calendar. The others are the weekdays above it. */
export const quickPatterns: Pattern[] = [weekday('Vrijdagen', 4), weekday('Zaterdagen', 5), ...weekends]

export type Frequency = 'week' | 'twoWeeks' | 'month'

/** The weekday with Monday as 0. */
export function weekdayOf(day: string): number {
  return (new Date(`${day}T00:00`).getDay() + 6) % 7
}

/**
 * All choices that start from one day up to and including another. Every two
 * weeks counts from the first week that has one. Every month takes the same one
 * as the first, such as the second Friday, and the last if there is no fifth.
 */
export function repeat(
  patterns: Pattern[],
  frequency: Frequency,
  from: string,
  to: string,
): Choice[] {
  const all: Choice[] = []
  for (let day = from; day <= to; day = addDays(day, 1)) {
    const pattern = patterns.find((other) => other.weekday === weekdayOf(day))
    if (pattern) all.push({ day, days: pattern.days })
  }
  if (frequency === 'week' || all.length === 0) return all

  if (frequency === 'twoWeeks') {
    const weekOf = (day: string) => addDays(day, -weekdayOf(day))
    const wanted = new Set<string>()
    for (let week = weekOf(all[0]!.day); week <= to; week = addDays(week, 14)) wanted.add(week)
    return all.filter(({ day }) => wanted.has(weekOf(day)))
  }

  const placeInMonth = (day: string) => Math.ceil(Number(day.slice(-2)) / 7)
  const isLastInMonth = (day: string) => addDays(day, 7).slice(0, 7) !== day.slice(0, 7)
  const places = new Map<number, number>()
  for (const { day } of all) {
    if (!places.has(weekdayOf(day))) places.set(weekdayOf(day), placeInMonth(day))
  }
  return all.filter(({ day }) => {
    const place = places.get(weekdayOf(day))!
    return place === 5 ? isLastInMonth(day) : placeInMonth(day) === place
  })
}

/** Every day of a choice. */
export function daysOf({ day, days }: Choice): string[] {
  return Array.from({ length: days }, (_, index) => addDays(day, index))
}

/** Adds choices, earliest first. One that starts on the same day as an old one takes its place. */
export function addChoices(choices: Choice[], added: Choice[]): Choice[] {
  const days = new Set(added.map(({ day }) => day))
  return [...choices.filter(({ day }) => !days.has(day)), ...added].sort((a, b) =>
    a.day.localeCompare(b.day),
  )
}

export function removeChoices(choices: Choice[], removed: Choice[]): Choice[] {
  return choices.filter((choice) => !removed.some((other) => isSame(choice, other)))
}

export function hasAll(choices: Choice[], wanted: Choice[]): boolean {
  return wanted.length > 0 && wanted.every((other) => choices.some((choice) => isSame(choice, other)))
}

/** What a tap on a day does: adds it, or takes out every choice that it is part of. */
export function toggleDay(choices: Choice[], day: string): Choice[] {
  const touched = choices.filter((choice) => daysOf(choice).includes(day))
  return touched.length > 0 ? removeChoices(choices, touched) : addChoices(choices, [{ day, days: 1 }])
}

function isSame(a: Choice, b: Choice): boolean {
  return a.day === b.day && a.days === b.days
}

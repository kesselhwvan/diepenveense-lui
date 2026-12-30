import { addDays } from '../../components/days'

/** Something to choose in a poll: one day, or more in a row, such as a weekend. */
export interface Choice {
  /** The first day, as YYYY-MM-DD. Each day can start only one choice. */
  day: string
  days: number
}

/** The database takes no more at once. */
export const mostChoices = 100

/** A choice that comes back, on one weekday or from there on. */
export interface Pattern {
  /** The weekday it starts on, with Monday as 0. */
  weekday: number
  days: number
}

export const weekdays = ['ma', 'di', 'wo', 'do', 'vr', 'za', 'zo']

/**
 * Turns weekdays into choices: each on its own, or together with those next to
 * it. Saturday, Sunday and Monday are next to each other too.
 */
export function toPatterns(chosenWeekdays: number[], areTogether: boolean): Pattern[] {
  if (!areTogether) return chosenWeekdays.map((weekday) => ({ weekday, days: 1 }))
  if (chosenWeekdays.length === 7) return [{ weekday: 0, days: 7 }]
  const isChosen = (weekday: number) => chosenWeekdays.includes(weekday % 7)
  return chosenWeekdays
    .filter((weekday) => !isChosen(weekday + 6))
    .map((weekday) => {
      let days = 1
      while (isChosen(weekday + days)) days++
      return { weekday, days }
    })
}

/** Whether some weekdays are next to each other. */
export function haveNeighbors(chosenWeekdays: number[]): boolean {
  return toPatterns(chosenWeekdays, true).some(({ days }) => days > 1)
}

export type Frequency = 'week' | 'twoWeeks' | 'month'

/** The weekday with Monday as 0. */
function weekdayOf(day: string): number {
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

export interface Period {
  from: string
  to: string
}

/** What someone filled in to choose dates. `chosen` gives the dates themselves. */
export interface Selection {
  /** With Monday as 0. */
  weekdays: number[]
  /** Whether weekdays next to each other are one choice, such as a weekend. */
  areTogether: boolean
  frequency: Frequency
  /** Such as 2027-03. Not used with a period. */
  months: string[]
  period: Period | null
  /** Single days that were tapped in the calendar. */
  added: string[]
  /** The first days of what was taken out in the calendar. */
  removed: string[]
}

export const nothingSelected: Selection = {
  weekdays: [],
  areTogether: true,
  frequency: 'week',
  months: [],
  period: null,
  added: [],
  removed: [],
}

/** From the first to the last chosen month, or the chosen period. */
export function periodOf({ months, period }: Selection): Period | null {
  if (period || months.length === 0) return period
  const sorted = [...months].sort()
  return { from: `${sorted[0]}-01`, to: lastOfMonth(sorted.at(-1)!) }
}

export function lastOfMonth(month: string): string {
  return addDays(`${addDays(`${month}-28`, 4).slice(0, 7)}-01`, -1)
}

/** What the weekdays give, before anything was changed in the calendar. */
function fromWeekdays(selection: Selection, today: string): Choice[] {
  const period = periodOf(selection)
  if (!period) return []
  const from = period.from < today ? today : period.from
  // Every two weeks goes on through the months in between.
  const patterns = toPatterns(selection.weekdays, selection.areTogether)
  return repeat(patterns, selection.frequency, from, period.to).filter(
    ({ day }) => selection.period !== null || selection.months.includes(day.slice(0, 7)),
  )
}

/** The chosen dates, earliest first, without those that are in the poll already. */
export function chosen(selection: Selection, taken: Choice[], today: string): Choice[] {
  const { added, removed } = selection
  const regular = fromWeekdays(selection, today).filter(({ day }) => !removed.includes(day))
  // A single day that is part of a weekend by now does not count twice.
  const covered = new Set(regular.flatMap(daysOf))
  const single = added.filter((day) => !covered.has(day)).map((day) => ({ day, days: 1 }))
  return [...regular, ...single]
    .filter(({ day }) => !taken.some((other) => other.day === day))
    .sort((a, b) => a.day.localeCompare(b.day))
}

export function toggleWeekday(selection: Selection, weekday: number): Selection {
  const { weekdays } = selection
  return {
    ...selection,
    weekdays: weekdays.includes(weekday)
      ? weekdays.filter((other) => other !== weekday)
      : [...weekdays, weekday],
  }
}

/** The twelve months of a year, such as 2027-01. */
export function monthsOf(year: number): string[] {
  return Array.from({ length: 12 }, (_, index) => `${year}-${String(index + 1).padStart(2, '0')}`)
}

/** This year, or the next one if none of the chosen weekdays is still to come in this one. */
export function firstYear(selection: Selection, today: string): number {
  const year = Number(today.slice(0, 4))
  return monthsOf(year).every((month) => isOver(selection, month, today)) ? year + 1 : year
}

/** Whether none of the chosen weekdays is still to come in a month. */
export function isOver(selection: Selection, month: string, today: string): boolean {
  if (selection.weekdays.length === 0) return false
  const inMonth = { ...selection, frequency: 'week' as const, period: null, months: [month] }
  return fromWeekdays(inMonth, today).length === 0
}

/** Turns a month on or off. Takes the place of a period. */
export function toggleMonth(selection: Selection, month: string): Selection {
  const { months } = selection
  return {
    ...selection,
    period: null,
    months: months.includes(month) ? months.filter((other) => other !== month) : [...months, month],
  }
}

/**
 * What a tap on a day in the calendar does. It takes out every choice that the day
 * is part of. Otherwise it brings back what was taken out there, or adds the day.
 */
export function toggleDay(selection: Selection, taken: Choice[], day: string, today: string): Selection {
  const { added, removed } = selection
  const touches = (choice: Choice) => daysOf(choice).includes(day)
  const firstDays = chosen(selection, taken, today).filter(touches).map((choice) => choice.day)
  if (firstDays.length > 0) {
    return {
      ...selection,
      added: added.filter((other) => other !== day && !firstDays.includes(other)),
      removed: [...new Set([...removed, ...firstDays])],
    }
  }
  const back = fromWeekdays(selection, today).filter(touches).map((choice) => choice.day)
  if (back.some((other) => removed.includes(other))) {
    return { ...selection, removed: removed.filter((other) => !back.includes(other)) }
  }
  return { ...selection, added: [...added, day] }
}

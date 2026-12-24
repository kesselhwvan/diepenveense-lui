import { toDay } from '../../components/days'

/**
 * The days of a month for a calendar that starts on Monday. It begins with a
 * null for each weekday before the first.
 */
export function daysInMonth(year: number, monthIndex: number): (string | null)[] {
  const emptyDays = (new Date(year, monthIndex, 1).getDay() + 6) % 7
  const length = new Date(year, monthIndex + 1, 0).getDate()
  return [
    ...Array.from({ length: emptyDays }, () => null),
    ...Array.from({ length }, (_, index) => toDay(year, monthIndex, index + 1)),
  ]
}

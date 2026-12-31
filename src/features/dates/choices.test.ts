import { expect, it } from 'vitest'
import {
  chosen,
  firstYear,
  lastOfMonth,
  monthsOf,
  nothingSelected,
  repeat,
  toggleDay,
  toggleMonth,
  haveNeighbors,
  isOver,
  toggleWeekday,
  toPatterns,
  type Choice,
  type Frequency,
  type Pattern,
  type Selection,
} from './choices'

const friday: Pattern = { weekday: 4, days: 1 }
const saturday: Pattern = { weekday: 5, days: 1 }
const sunday: Pattern = { weekday: 6, days: 1 }
const weekend: Pattern = { weekday: 5, days: 2 }
const text = (choices: Choice[]) => choices.map(({ day, days }) => `${day.slice(5)}/${days}`).join(' ')
const list = (patterns: Pattern[], frequency: Frequency, from: string, to: string) =>
  text(repeat(patterns, frequency, from, to))

it('knows the weekends', () => {
  // 1 March 2027 is a Monday.
  expect(list([weekend], 'week', '2027-03-01', '2027-03-31')).toBe('03-06/2 03-13/2 03-20/2 03-27/2')
  expect(list([{ weekday: 4, days: 3 }], 'week', '2027-03-01', '2027-03-14')).toBe('03-05/3 03-12/3')
})

it('includes both ends, and a weekend that starts on the last day', () => {
  expect(list([weekend], 'week', '2027-07-31', '2027-07-31')).toBe('07-31/2')
  expect(list([weekend], 'week', '2027-08-01', '2027-08-06')).toBe('')
})

it('skips every other week, the same one for all days', () => {
  expect(list([friday], 'twoWeeks', '2027-03-05', '2027-04-30')).toBe('03-05/1 03-19/1 04-02/1 04-16/1 04-30/1')
  // From a Saturday on: the first Friday is in the week after that.
  expect(list([friday, weekend], 'twoWeeks', '2027-03-06', '2027-04-03')).toBe('03-06/2 03-19/1 03-20/2 04-02/1 04-03/2')
})

it('keeps its place in the month', () => {
  expect(list([friday], 'month', '2027-03-01', '2027-06-30')).toBe('03-05/1 04-02/1 05-07/1 06-04/1')
  expect(list([friday], 'month', '2027-03-08', '2027-05-31')).toBe('03-12/1 04-09/1 05-14/1')
  // The fifth Saturday is the last one in other months.
  expect(list([saturday], 'month', '2027-05-29', '2027-07-31')).toBe('05-29/1 06-26/1 07-31/1')
})

it('stays right when the clock changes', () => {
  // Summer time starts on 28 March 2027 and ends on 31 October 2027.
  expect(list([sunday], 'week', '2027-03-21', '2027-04-04')).toBe('03-21/1 03-28/1 04-04/1')
  expect(list([sunday], 'week', '2027-10-24', '2027-11-07')).toBe('10-24/1 10-31/1 11-07/1')
})

const today = '2027-03-10'
const select = (changed: Partial<Selection>): Selection => ({ ...nothingSelected, ...changed })
const result = (selection: Selection, taken: Choice[] = []) => text(chosen(selection, taken, today))
const tap = (selection: Selection, ...days: string[]) =>
  days.reduce((current, day) => toggleDay(current, [], day, today), selection)

it('combines several days and months, from today on', () => {
  expect(result(select({ weekdays: [2, 5, 6], months: ['2027-04', '2027-03'] }))).toBe(
    '03-10/1 03-13/2 03-17/1 03-20/2 03-24/1 03-27/2 03-31/1 04-03/2 04-07/1 04-10/2 04-14/1 04-17/2 04-21/1 04-24/2 04-28/1',
  )
  expect(result(select({ weekdays: [4] }))).toBe('')
  expect(result(select({ months: ['2027-03'] }))).toBe('')
})

it('goes on every other week through a month that is not chosen', () => {
  // 12 and 26 March, (9 and 23 April), 7 and 21 May.
  const selection = select({ weekdays: [4], frequency: 'twoWeeks', months: ['2027-03', '2027-05'] })
  expect(result(selection)).toBe('03-12/1 03-26/1 05-07/1 05-21/1')
})

it('takes a period instead of months', () => {
  const selection = select({ weekdays: [4], period: { from: '2027-03-01', to: '2027-03-26' } })
  expect(result(selection)).toBe('03-12/1 03-19/1 03-26/1')
  expect(toggleMonth(selection, '2027-04')).toMatchObject({ period: null, months: ['2027-04'] })
})

it('leaves out what is in the poll already', () => {
  const selection = select({ weekdays: [4], months: ['2027-03'], added: ['2027-03-16'] })
  expect(result(selection, [{ day: '2027-03-19', days: 3 }])).toBe('03-12/1 03-16/1 03-26/1')
})

it('changes single days in the calendar', () => {
  const start = select({ weekdays: [5, 6], months: ['2027-03'] })
  // The Sunday belongs to its weekend.
  const changed = tap(start, '2027-03-21', '2027-03-18')
  expect(result(changed)).toBe('03-13/2 03-18/1 03-27/2')
  expect(result(tap(changed, '2027-03-18', '2027-03-20'))).toBe('03-13/2 03-20/2 03-27/2')
  // A single day that was taken out comes back.
  expect(result(tap(select({}), '2027-03-18', '2027-03-18', '2027-03-18'))).toBe('03-18/1')
})

it('keeps those changes when something else changes', () => {
  const changed = tap(select({ weekdays: [5, 6], months: ['2027-03'] }), '2027-03-20', '2027-03-18')
  expect(result(toggleMonth(changed, '2027-04'))).toBe('03-13/2 03-18/1 03-27/2 04-03/2 04-10/2 04-17/2 04-24/2')
  // With Monday too, it is a long weekend.
  expect(result(toggleWeekday(changed, 0))).toBe('03-13/3 03-18/1 03-27/3')
  expect(result({ ...changed, areTogether: false })).toBe('03-13/1 03-14/1 03-18/1 03-21/1 03-27/1 03-28/1')
})

it('makes a tapped day part of a weekend that is chosen later', () => {
  const later = {
    ...tap(select({ months: ['2027-03'] }), '2027-03-13', '2027-03-21'),
    weekdays: [5, 6],
  }
  expect(result(later)).toBe('03-13/2 03-20/2 03-27/2')
  expect(result(tap(later, '2027-03-13', '2027-03-21'))).toBe('03-27/2')
})

it('has one choice for each first day', () => {
  const both = select({ weekdays: [4], months: ['2027-03'], added: ['2027-03-12'] })
  expect(result(both)).toBe('03-12/1 03-19/1 03-26/1')
})

it('knows the last day of a month', () => {
  expect(['2027-02', '2028-02', '2027-04', '2027-12'].map(lastOfMonth)).toEqual([
    '2027-02-28',
    '2028-02-29',
    '2027-04-30',
    '2027-12-31',
  ])
})

it('puts weekdays next to each other together', () => {
  const show = (weekdays: number[], areTogether = true) =>
    toPatterns(weekdays, areTogether)
      .map(({ weekday, days }) => `${weekday}/${days}`)
      .sort()
      .join(' ')
  expect(show([6, 5])).toBe('5/2')
  expect(show([6, 5], false)).toBe('5/1 6/1')
  expect(show([4, 5, 6])).toBe('4/3')
  // Around the end of the week.
  expect(show([0, 5, 6, 2])).toBe('2/1 5/3')
  expect(show([0, 1, 3, 4])).toBe('0/2 3/2')
  expect(show([0, 1, 2, 3, 4, 5, 6])).toBe('0/7')
  expect(show([1, 2, 3, 4, 5, 6])).toBe('1/6')
  expect([[], [4], [2, 4], [6, 0]].map(haveNeighbors)).toEqual([false, false, false, true])
})

it('knows when a month has none of the days left', () => {
  const over = (weekdays: number[], month: string, changed = {}) =>
    isOver(select({ weekdays, ...changed }), month, '2026-12-30')
  // 30 December 2026 is a Wednesday.
  expect(over([4], '2026-12')).toBe(true)
  expect(over([4, 3], '2026-12', { areTogether: false })).toBe(false)
  expect(over([2], '2026-12')).toBe(false)
  expect(over([4], '2027-01', { frequency: 'month' })).toBe(false)
  expect(over([], '2026-12')).toBe(false)
})

it('starts with next year if none of the days is left in this one', () => {
  const start = (weekdays: number[], today: string) => firstYear(select({ weekdays }), today)
  expect(start([4], '2026-12-30')).toBe(2027)
  expect(start([3], '2026-12-30')).toBe(2026)
  expect(start([], '2026-12-30')).toBe(2026)
  expect(start([4], '2026-07-01')).toBe(2026)
  expect(monthsOf(2027).join()).toMatch(/^2027-01,2027-02,.*,2027-12$/)
})

it('combines months of different years', () => {
  const selection = select({ weekdays: [5, 6], months: ['2028-01', '2027-12'] })
  expect(result(selection)).toBe('12-04/2 12-11/2 12-18/2 12-25/2 01-01/2 01-08/2 01-15/2 01-22/2 01-29/2')
})

it('turns one day or month off, and leaves the others on', () => {
  const start = select({ weekdays: [2, 4], months: ['2027-04', '2027-05'] })
  expect(toggleWeekday(start, 2).weekdays).toEqual([4])
  expect(toggleWeekday(start, 0).weekdays).toEqual([2, 4, 0])
  expect(toggleMonth(start, '2027-04').months).toEqual(['2027-05'])
})

it('includes an every other week that starts on the last day', () => {
  // 1 March 2027 is a Monday, and so is the 15th.
  expect(list([{ weekday: 0, days: 1 }], 'twoWeeks', '2027-03-01', '2027-03-15')).toBe('03-01/1 03-15/1')
})

it('takes out only the day that is tapped', () => {
  const start = tap(select({}), '2027-03-16', '2027-03-18', '2027-03-19')
  expect(result(tap(start, '2027-03-18'))).toBe('03-16/1 03-19/1')
})

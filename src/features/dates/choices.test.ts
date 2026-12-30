import { expect, it } from 'vitest'
import {
  chosen,
  lastOfMonth,
  nothingSelected,
  repeat,
  toggleDay,
  toggleMonth,
  togglePattern,
  weekdays,
  weekends,
  type Choice,
  type Frequency,
  type Pattern,
  type Selection,
} from './choices'

const [weekend, longFriday, longMonday] = weekends as [Pattern, Pattern, Pattern]
const friday = weekdays[4]!
const text = (choices: Choice[]) => choices.map(({ day, days }) => `${day.slice(5)}/${days}`).join(' ')
const list = (patterns: Pattern[], frequency: Frequency, from: string, to: string) =>
  text(repeat(patterns, frequency, from, to))

it('knows the weekends', () => {
  // 1 March 2027 is a Monday.
  expect(list([weekend], 'week', '2027-03-01', '2027-03-31')).toBe('03-06/2 03-13/2 03-20/2 03-27/2')
  expect(list([longFriday], 'week', '2027-03-01', '2027-03-14')).toBe('03-05/3 03-12/3')
  expect(list([longMonday], 'week', '2027-03-01', '2027-03-14')).toBe('03-06/3 03-13/3')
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
  expect(list([weekdays[5]!], 'month', '2027-05-29', '2027-07-31')).toBe('05-29/1 06-26/1 07-31/1')
})

it('stays right when the clock changes', () => {
  // Summer time starts on 28 March 2027 and ends on 31 October 2027.
  expect(list([weekdays[6]!], 'week', '2027-03-21', '2027-04-04')).toBe('03-21/1 03-28/1 04-04/1')
  expect(list([weekdays[6]!], 'week', '2027-10-24', '2027-11-07')).toBe('10-24/1 10-31/1 11-07/1')
})

const today = '2027-03-10'
const select = (changed: Partial<Selection>): Selection => ({ ...nothingSelected, ...changed })
const result = (selection: Selection, taken: Choice[] = []) => text(chosen(selection, taken, today))
const tap = (selection: Selection, ...days: string[]) =>
  days.reduce((current, day) => toggleDay(current, [], day, today), selection)

it('combines several days and months, from today on', () => {
  expect(result(select({ patterns: [friday, weekend], months: ['2027-05', '2027-03'] }))).toBe(
    '03-12/1 03-13/2 03-19/1 03-20/2 03-26/1 03-27/2 05-01/2 05-07/1 05-08/2 05-14/1 05-15/2 05-21/1 05-22/2 05-28/1 05-29/2',
  )
  expect(result(select({ patterns: [friday] }))).toBe('')
  expect(result(select({ months: ['2027-03'] }))).toBe('')
})

it('goes on every other week through a month that is not chosen', () => {
  // 12 and 26 March, (9 and 23 April), 7 and 21 May.
  const selection = select({ patterns: [friday], frequency: 'twoWeeks', months: ['2027-03', '2027-05'] })
  expect(result(selection)).toBe('03-12/1 03-26/1 05-07/1 05-21/1')
})

it('takes a period instead of months', () => {
  const selection = select({ patterns: [friday], period: { from: '2027-03-01', to: '2027-03-26' } })
  expect(result(selection)).toBe('03-12/1 03-19/1 03-26/1')
  expect(toggleMonth(selection, '2027-04')).toMatchObject({ period: null, months: ['2027-04'] })
})

it('leaves out what is in the poll already', () => {
  const selection = select({ patterns: [friday], months: ['2027-03'], added: ['2027-03-16'] })
  expect(result(selection, [{ day: '2027-03-19', days: 3 }])).toBe('03-12/1 03-16/1 03-26/1')
})

it('changes single days in the calendar', () => {
  const start = select({ patterns: [weekend], months: ['2027-03'] })
  // The Sunday belongs to its weekend.
  const changed = tap(start, '2027-03-21', '2027-03-18')
  expect(result(changed)).toBe('03-13/2 03-18/1 03-27/2')
  expect(result(tap(changed, '2027-03-18', '2027-03-20'))).toBe('03-13/2 03-20/2 03-27/2')
  // A single day that was taken out comes back.
  expect(result(tap(select({}), '2027-03-18', '2027-03-18', '2027-03-18'))).toBe('03-18/1')
})

it('keeps those changes when something else changes', () => {
  const changed = tap(select({ patterns: [weekend], months: ['2027-03'] }), '2027-03-20', '2027-03-18')
  expect(result(toggleMonth(changed, '2027-04'))).toBe('03-13/2 03-18/1 03-27/2 04-03/2 04-10/2 04-17/2 04-24/2')
  expect(result(togglePattern(changed, longMonday))).toBe('03-13/3 03-18/1 03-27/3')
  expect(result(togglePattern(changed, weekend))).toBe('03-18/1')
})

it('makes a tapped day part of a weekend that is chosen later', () => {
  const later = togglePattern(tap(select({ months: ['2027-03'] }), '2027-03-13', '2027-03-21'), weekend)
  expect(result(later)).toBe('03-13/2 03-20/2 03-27/2')
  expect(result(tap(later, '2027-03-13', '2027-03-21'))).toBe('03-27/2')
})

it('has one choice for each first day', () => {
  const both = select({ patterns: [friday], months: ['2027-03'], added: ['2027-03-12'] })
  expect(result(both)).toBe('03-12/1 03-19/1 03-26/1')
  expect(togglePattern(select({ patterns: [weekdays[5]!] }), weekend).patterns).toEqual([weekend])
})

it('knows the last day of a month', () => {
  expect(['2027-02', '2028-02', '2027-04', '2027-12'].map(lastOfMonth)).toEqual([
    '2027-02-28',
    '2028-02-29',
    '2027-04-30',
    '2027-12-31',
  ])
})

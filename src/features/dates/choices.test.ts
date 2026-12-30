import { expect, it } from 'vitest'
import {
  addChoices,
  hasAll,
  quickPatterns,
  repeat,
  toggleDay,
  weekdays,
  weekends,
  type Choice,
  type Frequency,
  type Pattern,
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
  expect(quickPatterns.map(({ name }) => name)).toEqual([
    'Vrijdagen',
    'Zaterdagen',
    'Weekenden',
    'Lang weekend (vrijdag)',
    'Lang weekend (maandag)',
  ])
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

it('taps a day in and out, also in the middle of a weekend', () => {
  const start = repeat([longFriday], 'week', '2027-03-01', '2027-03-14')
  expect(text(toggleDay(start, '2027-03-02'))).toBe('03-02/1 03-05/3 03-12/3')
  expect(text(toggleDay(start, '2027-03-06'))).toBe('03-12/3')
})

it('has one choice for each first day', () => {
  const single: Choice[] = [{ day: '2027-03-06', days: 1 }]
  const double: Choice[] = [{ day: '2027-03-06', days: 2 }]
  expect(addChoices(single, double)).toEqual(double)
  expect(hasAll(single, double)).toBe(false)
  expect(hasAll(double, double)).toBe(true)
  expect(hasAll(double, [])).toBe(false)
})

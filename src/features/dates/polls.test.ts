import { describe, expect, it } from 'vitest'
import { daysInMonth } from '../../components/month'
import { bestDays, isPast, progress, toggleDay, withAnswer } from './polls'
import type { Poll, PollDate } from './types'

function date(day: string, yes: number, no = 0): PollDate {
  const answer = (available: boolean) => (_: unknown, index: number) => ({
    personId: `${available}${index}`,
    name: 'x',
    available,
  })
  return {
    day,
    answers: [
      ...Array.from({ length: yes }, answer(true)),
      ...Array.from({ length: no }, answer(false)),
    ],
  }
}

function poll(...dates: PollDate[]): Poll {
  const members = [
    { id: 'a', name: 'Anna' },
    { id: 'b', name: 'Bram' },
  ]
  return { id: 'p', name: 'x', members, locked: false, deleted: false, canManage: false, createdById: null, dates }
}

describe('bestDays', () => {
  it('finds the days with the most yes answers', () => {
    const dates = [date('2027-01-09', 2), date('2027-01-10', 1, 5), date('2027-01-16', 2)]
    expect(bestDays(dates)).toEqual(['2027-01-09', '2027-01-16'])
  })

  it('finds nothing when nobody said yes', () => {
    expect(bestDays([date('2027-01-09', 0, 3)])).toEqual([])
    expect(bestDays([])).toEqual([])
  })
})

it('keeps a poll current until its last date has passed', () => {
  const dated = poll(date('2027-01-09', 0), date('2027-01-16', 0))
  expect(isPast(dated, '2027-01-16')).toBe(false)
  expect(isPast(dated, '2027-01-17')).toBe(true)
  expect(isPast(poll(), '2027-01-17')).toBe(false)
})

it('chooses a day in order, and takes it out again', () => {
  const two = toggleDay(['2027-01-16'], '2027-01-09')
  expect(two).toEqual(['2027-01-09', '2027-01-16'])
  expect(toggleDay(two, '2027-01-09')).toEqual(['2027-01-16'])
})

it('adds or changes one answer, in the order of the people', () => {
  const start = poll({ day: '2027-01-09', answers: [] }, date('2027-01-16', 1))
  const once = withAnswer(start, '2027-01-09', 'b', true)
  const twice = withAnswer(once, '2027-01-09', 'a', false)
  expect(withAnswer(twice, '2027-01-09', 'b', false).dates[0]!.answers).toEqual([
    { personId: 'a', name: 'Anna', available: false },
    { personId: 'b', name: 'Bram', available: false },
  ])
  expect(twice.dates[1]).toBe(start.dates[1])
})

it('tells who has answered every date', () => {
  let current = poll({ day: '2027-01-09', answers: [] }, { day: '2027-01-16', answers: [] })
  current = withAnswer(current, '2027-01-09', 'a', true)
  current = withAnswer(current, '2027-01-16', 'a', false)
  current = withAnswer(current, '2027-01-16', 'b', true)
  expect(progress(current)).toEqual({
    done: [{ id: 'a', name: 'Anna' }],
    waiting: [{ person: { id: 'b', name: 'Bram' }, answered: 1 }],
  })
})

describe('daysInMonth', () => {
  it('starts on Monday', () => {
    // 1 January 2027 is a Friday.
    expect(daysInMonth(2027, 0).slice(0, 5)).toEqual([null, null, null, null, '2027-01-01'])
    expect(daysInMonth(2027, 0).at(-1)).toBe('2027-01-31')
  })

  it('handles a month that starts on Sunday and a leap year', () => {
    expect(daysInMonth(2026, 10).indexOf('2026-11-01')).toBe(6)
    expect(daysInMonth(2028, 1).at(-1)).toBe('2028-02-29')
  })
})

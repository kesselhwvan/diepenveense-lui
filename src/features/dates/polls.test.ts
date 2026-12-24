import { describe, expect, it } from 'vitest'
import { daysInMonth } from './month'
import { bestDays, isPast, withAnswer } from './polls'
import type { PollDate } from './types'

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
  const poll = { id: 'p', name: 'x', dates: [date('2027-01-09', 0), date('2027-01-16', 0)] }
  expect(isPast(poll, '2027-01-16')).toBe(false)
  expect(isPast(poll, '2027-01-17')).toBe(true)
})

it('adds or changes one answer, in the order of the people', () => {
  const people = [
    { id: 'a', name: 'Anna' },
    { id: 'b', name: 'Bram' },
  ]
  const poll = { id: 'p', name: 'x', dates: [{ day: '2027-01-09', answers: [] }, date('2027-01-16', 1)] }
  const once = withAnswer(poll, '2027-01-09', 'b', true, people)
  const twice = withAnswer(once, '2027-01-09', 'a', false, people)
  expect(withAnswer(twice, '2027-01-09', 'b', false, people).dates[0]!.answers).toEqual([
    { personId: 'a', name: 'Anna', available: false },
    { personId: 'b', name: 'Bram', available: false },
  ])
  expect(twice.dates[1]).toBe(poll.dates[1])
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

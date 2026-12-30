import { describe, expect, it } from 'vitest'
import { daysInMonth } from '../../components/month'
import { bestDates, isPast, notDone, rank, withAnswer, withRest } from './polls'
import type { Answer, Poll, PollDate } from './types'

function date(day: string, yes = 0, maybe = 0, no = 0, days = 1): PollDate {
  const some = (answer: Answer, length: number) =>
    Array.from({ length }, (_, index) => ({ personId: `${answer}${index}`, name: 'x', answer, reason: null }))
  return {
    day,
    days,
    picked: false,
    answers: [...some('yes', yes), ...some('maybe', maybe), ...some('no', no)],
  }
}

function poll(...dates: PollDate[]): Poll {
  const members = [
    { id: 'a', name: 'Anna' },
    { id: 'b', name: 'Bram' },
  ]
  return { id: 'p', name: 'x', members, locked: false, deleted: false, canManage: false, createdById: null, dates }
}

it('ranks by yes, then by maybe, and shares a place', () => {
  const dates = [date('2027-01-09', 1, 5), date('2027-01-10', 2), date('2027-01-16', 2, 1), date('2027-01-17', 2, 1, 4)]
  expect(rank(dates).map(({ date, place }) => `${date.day.slice(-2)}:${place}`)).toEqual(['16:1', '17:1', '10:3', '09:4'])
  expect(bestDates(dates).map(({ day }) => day)).toEqual(['2027-01-16', '2027-01-17'])
})

it('has no favorite if nobody said yes', () => {
  expect(bestDates([date('2027-01-09', 0, 2, 3)])).toEqual([])
  expect(bestDates([])).toEqual([])
})

it('keeps a poll current until its last date has passed', () => {
  const dated = poll(date('2027-01-09'), date('2027-01-16', 0, 0, 0, 2))
  expect(isPast(dated, '2027-01-17')).toBe(false)
  expect(isPast(dated, '2027-01-18')).toBe(true)
  expect(isPast(poll(), '2027-01-17')).toBe(false)
  const picked = poll({ ...date('2027-01-09'), picked: true }, date('2027-01-16'))
  expect(isPast(picked, '2027-01-09')).toBe(false)
  expect(isPast(picked, '2027-01-10')).toBe(true)
})

it('adds or changes one answer, in the order of the people', () => {
  const start = poll(date('2027-01-09'), date('2027-01-16', 1))
  const once = withAnswer(start, '2027-01-09', 'b', 'maybe', 'Werk')
  const twice = withAnswer(once, '2027-01-09', 'a', 'no')
  expect(twice.dates[0]!.answers).toEqual([
    { personId: 'a', name: 'Anna', answer: 'no', reason: null },
    { personId: 'b', name: 'Bram', answer: 'maybe', reason: 'Werk' },
  ])
  expect(withAnswer(twice, '2027-01-09', 'b', 'yes').dates[0]!.answers[1]).toMatchObject({ answer: 'yes', reason: null })
  expect(twice.dates[1]).toBe(start.dates[1])
})

it('fills in the rest with yes, and tells who is not done', () => {
  const start = withAnswer(poll(date('2027-01-09'), date('2027-01-16')), '2027-01-09', 'a', 'no')
  expect(notDone(start)).toEqual([
    { person: { id: 'a', name: 'Anna' }, answered: 1 },
    { person: { id: 'b', name: 'Bram' }, answered: 0 },
  ])
  const done = withRest(start, 'a')
  expect(done.dates.map((date) => date.answers[0]!.answer)).toEqual(['no', 'yes'])
  expect(notDone(done).map(({ person }) => person.id)).toEqual(['b'])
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

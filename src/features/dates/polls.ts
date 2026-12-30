import type { Person } from '../groups/types'
import { daysOf } from './choices'
import type { Answer, Poll, PollDate } from './types'

export function count(date: PollDate, answer: Answer): number {
  return date.answers.filter((other) => other.answer === answer).length
}

export interface RankedDate {
  date: PollDate
  /** From 1. Dates that suit equally many share a place. */
  place: number
}

/** The date that suits most people first: most yes, then most maybe. */
export function rank(dates: PollDate[]): RankedDate[] {
  const score = (date: PollDate) => count(date, 'yes') * 1000 + count(date, 'maybe')
  const sorted = [...dates].sort((a, b) => score(b) - score(a) || a.day.localeCompare(b.day))
  return sorted.map((date) => ({
    date,
    place: sorted.findIndex((other) => score(other) === score(date)) + 1,
  }))
}

/** The dates that suit most people. Empty if nobody can on any date. */
export function bestDates(dates: PollDate[]): PollDate[] {
  return rank(dates)
    .filter(({ date, place }) => place === 1 && count(date, 'yes') > 0)
    .map(({ date }) => date)
}

/** Whether the picked date, or else every date, is before today. Unknown, so false, without dates. */
export function isPast(poll: Poll, today: string): boolean {
  const picked = poll.dates.filter((date) => date.picked)
  const dates = picked.length > 0 ? picked : poll.dates
  return dates.length > 0 && dates.every((date) => daysOf(date).at(-1)! < today)
}

/** Who has not answered every date yet, with how many dates they did answer. */
export function notDone(poll: Poll): { person: Person; answered: number }[] {
  return poll.members
    .map((person) => ({
      person,
      answered: poll.dates.filter((date) =>
        date.answers.some((answer) => answer.personId === person.id),
      ).length,
    }))
    .filter(({ answered }) => answered < poll.dates.length)
}

/** The poll with one answer added or changed. */
export function withAnswer(
  poll: Poll,
  day: string,
  personId: string,
  answer: Answer,
  reason: string | null = null,
): Poll {
  const answers = (date: PollDate) =>
    poll.members.flatMap((person) => {
      if (person.id === personId) return { personId, name: person.name, answer, reason }
      return date.answers.find((other) => other.personId === person.id) ?? []
    })
  return {
    ...poll,
    dates: poll.dates.map((date) => (date.day === day ? { ...date, answers: answers(date) } : date)),
  }
}

/** The poll with yes for every date that this person has not answered. */
export function withRest(poll: Poll, personId: string): Poll {
  return poll.dates
    .filter((date) => !date.answers.some((answer) => answer.personId === personId))
    .reduce((changed, date) => withAnswer(changed, date.day, personId, 'yes'), poll)
}

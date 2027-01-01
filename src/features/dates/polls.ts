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
  const sorted = dates
    .map((date) => ({ date, score: count(date, 'yes') * 1000 + count(date, 'maybe') }))
    .sort((a, b) => b.score - a.score || (a.date.day < b.date.day ? -1 : 1))
  let place = 1
  return sorted.map(({ date, score }, index) => {
    if (score !== sorted[index - 1]?.score) place = index + 1
    return { date, place }
  })
}

/** Whether the picked date, or else every date, is before today. Unknown, so false, without dates. */
export function isPast(poll: Poll, today: string): boolean {
  const picked = poll.dates.filter((date) => date.picked)
  const dates = picked.length > 0 ? picked : poll.dates
  return dates.length > 0 && dates.every((date) => daysOf(date).at(-1)! < today)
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

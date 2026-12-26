import type { Person } from '../groups/types'
import type { Poll, PollDate } from './types'

export function countYes(date: PollDate): number {
  return date.answers.filter((answer) => answer.available).length
}

/** The days with the most people who can come. Empty if nobody can on any day. */
export function bestDays(dates: PollDate[]): string[] {
  const most = Math.max(0, ...dates.map(countYes))
  return most === 0 ? [] : dates.filter((date) => countYes(date) === most).map((date) => date.day)
}

/** Whether every date in the poll is before today. Unknown, so false, without dates. */
export function isPast(poll: Poll, today: string): boolean {
  return poll.dates.length > 0 && poll.dates.every((date) => date.day < today)
}

/** Who has answered every date, and who has not, with how many dates they did answer. */
export function progress(poll: Poll): { done: Person[]; waiting: { person: Person; answered: number }[] } {
  const people = poll.members.map((person) => ({
    person,
    answered: poll.dates.filter((date) =>
      date.answers.some((answer) => answer.personId === person.id),
    ).length,
  }))
  return {
    done: people.filter(({ answered }) => answered === poll.dates.length).map(({ person }) => person),
    waiting: people.filter(({ answered }) => answered < poll.dates.length),
  }
}

/** The poll with one answer added or changed. */
export function withAnswer(
  poll: Poll,
  day: string,
  personId: string,
  available: boolean,
): Poll {
  const answers = (date: PollDate) =>
    poll.members.flatMap((person) => {
      if (person.id === personId) return { personId, name: person.name, available }
      return date.answers.find((answer) => answer.personId === person.id) ?? []
    })
  return {
    ...poll,
    dates: poll.dates.map((date) => (date.day === day ? { ...date, answers: answers(date) } : date)),
  }
}

/** Adds a day, or takes it out if it was chosen already. Earliest first. */
export function toggleDay(days: string[], day: string): string[] {
  return days.includes(day) ? days.filter((other) => other !== day) : [...days, day].sort()
}

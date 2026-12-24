import type { Poll, PollDate } from './types'

export function countYes(date: PollDate): number {
  return date.answers.filter((answer) => answer.available).length
}

/** The days with the most people who can come. Empty if nobody can on any day. */
export function bestDays(dates: PollDate[]): string[] {
  const most = Math.max(0, ...dates.map(countYes))
  return most === 0 ? [] : dates.filter((date) => countYes(date) === most).map((date) => date.day)
}

/** Whether every date in the poll is before today. */
export function isPast(poll: Poll, today: string): boolean {
  return poll.dates.every((date) => date.day < today)
}

export const pollsPageKey = 'polls'

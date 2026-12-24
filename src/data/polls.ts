import { withAnswer } from '../features/dates/polls'
import type { Poll } from '../features/dates/types'
import { loadPeople, type People } from './people'
import { createStore } from './store'
import { call, db } from './supabase'

interface PollRow {
  id: string
  name: string
  poll_dates: { day: string; poll_answers: { user_id: string; available: boolean }[] }[]
}

export interface Polls extends People {
  /** Newest first. */
  polls: Poll[]
}

export const polls = createStore<Polls>('polls', async () => {
  const [people, { data }] = await Promise.all([
    loadPeople(),
    db
      .from('polls')
      .select('id, name, poll_dates (day, poll_answers (user_id, available))')
      .order('created_at', { ascending: false })
      .overrideTypes<PollRow[], { merge: false }>()
      .throwOnError(),
  ])
  return { ...people, polls: data.map((row) => toPoll(row, people)) }
})

/** Returns the new poll's id. */
export function addPoll(name: string, days: string[]): Promise<string> {
  return polls.change(() => call('create_poll', { p_name: name, p_days: days }))
}

export function addPollDates(pollId: string, days: string[]): Promise<void> {
  return polls.change(() => call('add_poll_dates', { p_poll_id: pollId, p_days: days }))
}

/** Saves an answer. Only admins can do that for someone else. */
export function answerPoll(
  pollId: string,
  day: string,
  personId: string,
  available: boolean,
): Promise<void> {
  const isOwn = personId === polls.read().data?.currentPersonId
  const answer = { p_poll_id: pollId, p_day: day, p_available: available }
  return polls.changeAtOnce(
    () =>
      isOwn
        ? call('answer_poll', answer)
        : call('answer_poll_for', { ...answer, p_user_id: personId }),
    (data) => {
      const change = (poll: Poll) => withAnswer(poll, day, personId, available, data.people)
      return { ...data, polls: data.polls.map((poll) => (poll.id === pollId ? change(poll) : poll)) }
    },
  )
}

/** Admins only. */
export function renamePoll(pollId: string, name: string): Promise<void> {
  return polls.change(() => call('rename_poll', { p_poll_id: pollId, p_name: name }))
}

/** Admins only. Also deletes the answers for that day. The last date has to stay. */
export function deletePollDate(pollId: string, day: string): Promise<void> {
  return polls.change(() => call('delete_poll_date', { p_poll_id: pollId, p_day: day }))
}

/** Admins only. Deletes the poll for good. */
export function deletePoll(pollId: string): Promise<void> {
  return polls.change(
    () => call('delete_poll', { p_poll_id: pollId }),
    (data) => ({ ...data, polls: data.polls.filter((poll) => poll.id !== pollId) }),
  )
}

function toPoll(row: PollRow, { people }: People): Poll {
  return {
    id: row.id,
    name: row.name,
    dates: row.poll_dates
      .map((date) => ({
        day: date.day,
        // In the order of the people, so by name.
        answers: people.flatMap((person) => {
          const answer = date.poll_answers.find((other) => other.user_id === person.id)
          return answer ? { personId: person.id, name: person.name, available: answer.available } : []
        }),
      }))
      .sort((a, b) => a.day.localeCompare(b.day)),
  }
}

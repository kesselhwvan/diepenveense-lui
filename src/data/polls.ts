import { withAnswer } from '../features/dates/polls'
import type { Poll } from '../features/dates/types'
import { changedPeople, loadPeople, type People } from './people'
import { createStore } from './store'
import { call, db } from './supabase'

interface PollRow {
  id: string
  name: string
  locked: boolean
  deleted: boolean
  poll_members: { user_id: string }[]
  poll_dates: { day: string; poll_answers: { user_id: string; available: boolean }[] }[]
}

export interface Polls extends People {
  /** Newest first, including those the current person is not on. */
  polls: Poll[]
}

export const polls = createStore<Polls>('polls', async () => {
  const [people, { data }] = await Promise.all([
    loadPeople(),
    db
      .from('polls')
      .select(
        'id, name, locked, deleted, poll_members (user_id), poll_dates (day, poll_answers (user_id, available))',
      )
      .order('created_at', { ascending: false })
      .overrideTypes<PollRow[], { merge: false }>()
      .throwOnError(),
  ])
  return { ...people, polls: data.map((row) => toPoll(row, people)) }
})

/** Returns the new poll's id. Unless they are an admin, the current person is always on it. */
export function addPoll(name: string, days: string[], memberIds: string[]): Promise<string> {
  return polls.change(() =>
    call('create_poll', { p_name: name, p_days: days, p_member_ids: memberIds }),
  )
}

/** Puts the current person on the poll. */
export function joinPoll(pollId: string): Promise<void> {
  return polls.change(() => call('join_poll', { p_poll_id: pollId }))
}

/** The answers of people who are removed are deleted. */
export function updatePoll(
  pollId: string,
  name: string,
  chosenIds: string[],
  idsBefore: string[],
): Promise<void> {
  return polls.change(() =>
    call('update_poll', { p_poll_id: pollId, p_name: name, ...changedPeople(chosenIds, idsBefore) }),
  )
}

/** Nobody can join or leave a locked poll, and its name cannot change. */
export function setPollLocked(pollId: string, locked: boolean): Promise<void> {
  return polls.changeAtOnce(
    () => call('set_poll_locked', { p_poll_id: pollId, p_locked: locked }),
    (data) => withPoll(data, pollId, (poll) => ({ ...poll, locked })),
  )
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
    (data) => withPoll(data, pollId, (poll) => withAnswer(poll, day, personId, available)),
  )
}

/** Admins only. Also deletes the answers for that day. The last date has to stay. */
export function deletePollDate(pollId: string, day: string): Promise<void> {
  return polls.change(() => call('delete_poll_date', { p_poll_id: pollId, p_day: day }))
}

/** Admins only. Moves the poll to the trash. */
export function deletePoll(pollId: string): Promise<void> {
  return polls.change(
    () => call('set_poll_deleted', { p_poll_id: pollId, p_deleted: true }),
    (data) => withPoll(data, pollId, (poll) => ({ ...poll, deleted: true })),
  )
}

/** Admins only. */
export function restorePoll(pollId: string): Promise<void> {
  return polls.change(
    () => call('set_poll_deleted', { p_poll_id: pollId, p_deleted: false }),
    (data) => withPoll(data, pollId, (poll) => ({ ...poll, deleted: false })),
  )
}

/** Admins only. Deletes polls that are in the trash for good. */
export function erasePolls(pollIds: string[]): Promise<void> {
  return polls.change(
    () => call('erase_polls', { p_poll_ids: pollIds }),
    (data) => ({ ...data, polls: data.polls.filter((poll) => !pollIds.includes(poll.id)) }),
  )
}

function withPoll(data: Polls, pollId: string, change: (poll: Poll) => Poll): Polls {
  return { ...data, polls: data.polls.map((poll) => (poll.id === pollId ? change(poll) : poll)) }
}

function toPoll(row: PollRow, { people, isAdmin }: People): Poll {
  const memberIds = new Set(row.poll_members.map((member) => member.user_id))
  const members = people.filter((person) => memberIds.has(person.id))
  return {
    id: row.id,
    name: row.name,
    members,
    locked: row.locked,
    deleted: row.deleted,
    canManage: isAdmin,
    dates: row.poll_dates
      .map((date) => ({
        day: date.day,
        // In the order of the people, so by name.
        answers: members.flatMap(({ id, name }) => {
          const answer = date.poll_answers.find((other) => other.user_id === id)
          return answer ? { personId: id, name, available: answer.available } : []
        }),
      }))
      .sort((a, b) => a.day.localeCompare(b.day)),
  }
}

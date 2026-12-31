import type { Choice } from '../features/dates/choices'
import { withAnswer } from '../features/dates/polls'
import type { Answer, Poll } from '../features/dates/types'
import { changedPeople, loadPeople, newMembers, withPeople, type People } from './people'
import { createStore } from './store'
import { call, db } from './supabase'

interface PollRow {
  id: string
  name: string
  locked: boolean
  deleted: boolean
  created_by: string | null
  poll_members: { user_id: string }[]
  poll_dates: {
    day: string
    days: number
    picked: boolean
    /** Neither available nor unavailable means maybe. */
    poll_answers: { user_id: string; available: boolean | null; reason: string | null }[]
  }[]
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
        'id, name, locked, deleted, created_by, poll_members (user_id), poll_dates (day, days, picked, poll_answers (user_id, available, reason))',
      )
      .order('created_at', { ascending: false })
      .overrideTypes<PollRow[], { merge: false }>()
      .throwOnError(),
  ])
  return { ...people, polls: data.map((row) => toPoll(row, people)) }
})

/** Returns the new poll's id. Unless they are an admin, the current person is always on it. */
export function addPoll(
  name: string,
  choices: Choice[],
  memberIds: string[],
  locked: boolean,
): Promise<string> {
  return polls.change(
    () =>
      call<string>('create_poll', {
        p_name: name,
        p_member_ids: memberIds,
        p_locked: locked,
        ...choiceParameters(choices),
      }),
    (data, id) => ({
      ...data,
      polls: [
        {
          id,
          name,
          locked,
          deleted: false,
          canManage: data.isAdmin,
          createdById: data.currentPersonId,
          members: newMembers(data, memberIds),
          dates: choices.map((choice) => ({ ...choice, picked: false, answers: [] })),
        },
        ...data.polls.filter((poll) => poll.id !== id),
      ],
    }),
  )
}

/** Puts the current person on the poll. */
export function joinPoll(pollId: string): Promise<void> {
  return polls.change(() => call('join_poll', { p_poll_id: pollId }))
}

/** People who have answered cannot be removed. Without a name, the poll keeps the one it has. */
export function updatePoll(
  pollId: string,
  name: string | null,
  chosenIds: string[],
  idsBefore: string[],
): Promise<void> {
  return polls.change(
    () =>
      call('update_poll', { p_poll_id: pollId, p_name: name, ...changedPeople(chosenIds, idsBefore) }),
    (data) =>
      withPoll(data, pollId, (poll) => ({
        ...poll,
        name: name ?? poll.name,
        members: withPeople(data.people, poll.members, chosenIds, idsBefore),
      })),
  )
}

/** Nobody can join or leave a locked poll, and its name cannot change. */
export function setPollLocked(pollId: string, locked: boolean): Promise<void> {
  return polls.changeAtOnce(
    () => call('set_poll_locked', { p_poll_id: pollId, p_locked: locked }),
    (data) => withPoll(data, pollId, (poll) => ({ ...poll, locked })),
  )
}

export function addPollDates(pollId: string, choices: Choice[]): Promise<void> {
  return polls.change(() =>
    call('add_poll_dates', { p_poll_id: pollId, ...choiceParameters(choices) }),
  )
}

function choiceParameters(choices: Choice[]) {
  return { p_days: choices.map(({ day }) => day), p_lengths: choices.map(({ days }) => days) }
}

/** Saves the current person's own answer. */
export function answerPoll(
  pollId: string,
  day: string,
  answer: Answer,
  reason: string | null = null,
): Promise<void> {
  return polls.changeAtOnce(
    () =>
      call('answer_poll', {
        p_poll_id: pollId,
        p_day: day,
        p_available: answer === 'maybe' ? null : answer === 'yes',
        p_reason: reason,
      }),
    (data) =>
      withPoll(data, pollId, (poll) => withAnswer(poll, day, data.currentPersonId, answer, reason)),
  )
}

/** Makes this the final date, or none. For who made the poll, and admins. */
export function pickPollDate(pollId: string, day: string | null): Promise<void> {
  return polls.change(
    () => call('pick_poll_date', { p_poll_id: pollId, p_day: day }),
    (data) =>
      withPoll(data, pollId, (poll) => ({
        ...poll,
        dates: poll.dates.map((date) => ({ ...date, picked: date.day === day })),
      })),
  )
}

/** Admins only. Also deletes the answers for that day. The last date has to stay. */
export function deletePollDate(pollId: string, day: string): Promise<void> {
  return polls.change(() => call('delete_poll_date', { p_poll_id: pollId, p_day: day }))
}

/** Moves the poll to the trash. Admins only, or who made it while nobody has answered. */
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
    createdById: row.created_by,
    dates: row.poll_dates
      .map((date) => ({
        day: date.day,
        days: date.days,
        picked: date.picked,
        // In the order of the people, so by name.
        answers: members.flatMap(({ id, name }) => {
          const row = date.poll_answers.find((other) => other.user_id === id)
          if (!row) return []
          const answer: Answer = row.available === null ? 'maybe' : row.available ? 'yes' : 'no'
          return { personId: id, name, answer, reason: row.reason }
        }),
      }))
      .sort((a, b) => a.day.localeCompare(b.day)),
  }
}

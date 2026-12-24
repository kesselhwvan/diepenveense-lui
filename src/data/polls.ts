import type { Poll } from '../features/dates/types'
import { supabase } from './supabase'

interface PollRow {
  id: string
  name: string
  poll_dates: {
    day: string
    poll_answers: {
      user_id: string
      available: boolean
      profiles: { display_name: string }
    }[]
  }[]
}

const pollColumns =
  'id, name, poll_dates (day, poll_answers (user_id, available, profiles (display_name)))'

/** Newest first. */
export async function listPolls(): Promise<Poll[]> {
  const { data } = await supabase
    .from('polls')
    .select(pollColumns)
    .order('created_at', { ascending: false })
    .overrideTypes<PollRow[], { merge: false }>()
    .throwOnError()
  return data.map(toPoll)
}

export async function getPoll(pollId: string): Promise<Poll | undefined> {
  const { data } = await supabase
    .from('polls')
    .select(pollColumns)
    .eq('id', pollId)
    .overrideTypes<PollRow[], { merge: false }>()
    .throwOnError()
  return data.map(toPoll)[0]
}

/** Returns the new poll's id. */
export async function addPoll(name: string, days: string[]): Promise<string> {
  const { data } = await supabase
    .rpc('create_poll', { p_name: name, p_days: days })
    .throwOnError()
  return data
}

export async function addPollDates(pollId: string, days: string[]): Promise<void> {
  await supabase.rpc('add_poll_dates', { p_poll_id: pollId, p_days: days }).throwOnError()
}

/** Saves the current person's own answer. */
export async function answerPoll(pollId: string, day: string, available: boolean): Promise<void> {
  await supabase
    .rpc('answer_poll', { p_poll_id: pollId, p_day: day, p_available: available })
    .throwOnError()
}

/** Admins only: saves the answer of someone else. */
export async function answerPollFor(
  pollId: string,
  day: string,
  personId: string,
  available: boolean,
): Promise<void> {
  await supabase
    .rpc('answer_poll_for', {
      p_poll_id: pollId,
      p_day: day,
      p_user_id: personId,
      p_available: available,
    })
    .throwOnError()
}

/** Admins only. */
export async function renamePoll(pollId: string, name: string): Promise<void> {
  await supabase.rpc('rename_poll', { p_poll_id: pollId, p_name: name }).throwOnError()
}

/** Admins only. Also deletes the answers for that day. The last date has to stay. */
export async function deletePollDate(pollId: string, day: string): Promise<void> {
  await supabase.rpc('delete_poll_date', { p_poll_id: pollId, p_day: day }).throwOnError()
}

/** Admins only. Deletes the poll for good. */
export async function deletePoll(pollId: string): Promise<void> {
  await supabase.rpc('delete_poll', { p_poll_id: pollId }).throwOnError()
}

function toPoll(row: PollRow): Poll {
  return {
    id: row.id,
    name: row.name,
    dates: row.poll_dates
      .map((date) => ({
        day: date.day,
        answers: date.poll_answers
          .map((answer) => ({
            personId: answer.user_id,
            name: answer.profiles.display_name,
            available: answer.available,
          }))
          .sort((a, b) => a.name.localeCompare(b.name, 'nl')),
      }))
      .sort((a, b) => a.day.localeCompare(b.day)),
  }
}

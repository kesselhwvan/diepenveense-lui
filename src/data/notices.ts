import type { Choice } from '../features/dates/choices'
import type { Notice } from '../features/notices/types'
import { createStore } from './store'
import { call, db } from './supabase'

interface NoticeRow {
  id: number
  kind: Notice['kind']
  cents: number | null
  at: string
  seen: boolean
  actor: { display_name: string } | null
  trips: { id: string; name: string } | null
  polls: { id: string; name: string; poll_dates?: Choice[] } | null
  expenses: { description: string } | null
}

const mostShown = 20

/** What happened that concerns the current person, newest first. The database writes them. */
export const notices = createStore<Notice[]>('notices', async () => {
  const { data } = await db
    .from('notices')
    .select('id, kind, cents, at, seen, actor:profiles!actor_id (display_name), trips (id, name), polls (id, name, poll_dates (day, days)), expenses (description)')
    .eq('polls.poll_dates.picked', true)
    .order('id', { ascending: false })
    .limit(mostShown)
    .overrideTypes<NoticeRow[], { merge: false }>()
    .throwOnError()
  return data.flatMap((row) => {
    const group = row.trips ?? row.polls
    if (!group) return []
    return {
      id: row.id,
      kind: row.kind,
      service: row.trips ? ('expenses' as const) : ('dates' as const),
      groupId: group.id,
      groupName: group.name,
      actorName: row.actor?.display_name ?? null,
      description: row.expenses?.description ?? null,
      cents: row.cents,
      picked: row.polls?.poll_dates?.[0] ?? null,
      at: row.at,
      seen: row.seen,
    }
  })
})

/** Up to this one, because a newer one can have come in just now. */
export function seeNotices(lastId: number): Promise<void> {
  return notices.changeAtOnce(
    () => call('see_notices', { p_last_id: lastId }),
    (data) => data.map((notice) => (notice.id <= lastId ? { ...notice, seen: true } : notice)),
  )
}

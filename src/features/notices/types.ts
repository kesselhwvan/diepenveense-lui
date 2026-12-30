import type { Choice } from '../dates/choices'
import type { ServicePath } from '../../data/people'

export interface Notice {
  /** Goes up with every notice. */
  id: number
  /** Someone added you, everyone has signed off, the list is settled, you share in a new expense,
   * or the date is picked. */
  kind: 'added' | 'ready' | 'settled' | 'expense' | 'picked'
  service: ServicePath
  /** The list or date poll that it is about. */
  groupId: string
  groupName: string
  /** Who caused it. Empty if that person no longer uses the app. */
  actorName: string | null
  /** The expense, for "expense". */
  description: string | null
  /** For "settled": what you get back, or owe if it is below zero. For "expense": your part. */
  cents: number | null
  /** The date, for "picked". */
  picked: Choice | null
  /** Date and time in ISO format. */
  at: string
  seen: boolean
}

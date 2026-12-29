import type { ServicePath } from '../../data/people'

export interface Notice {
  /** Goes up with every notice. */
  id: number
  /** Someone added you, everyone has signed off, or the list is settled. */
  kind: 'added' | 'ready' | 'settled'
  service: ServicePath
  /** The list or date poll that it is about. */
  groupId: string
  groupName: string
  /** Who caused it. Empty if that person no longer uses the app. */
  actorName: string | null
  /** For "settled": what you get back, or owe if it is below zero. */
  cents: number | null
  /** Date and time in ISO format. */
  at: string
  seen: boolean
}

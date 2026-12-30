import type { Group } from '../groups/types'
import type { Choice } from './choices'

export type Answer = 'yes' | 'maybe' | 'no'

export interface PollAnswer {
  personId: string
  name: string
  answer: Answer
  /** Why someone may not come. Only with maybe, and not always. */
  reason: string | null
}

export interface PollDate extends Choice {
  /** Whether this is the final date. At most one in a poll. */
  picked: boolean
  answers: PollAnswer[]
}

/** Shown to the user as a "datumprikker". */
export interface Poll extends Group {
  /** Earliest first. Empty for someone who is not on the poll. */
  dates: PollDate[]
}

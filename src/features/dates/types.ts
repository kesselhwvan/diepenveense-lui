import type { Group } from '../groups/types'

export interface PollAnswer {
  personId: string
  name: string
  available: boolean
}

export interface PollDate {
  /** YYYY-MM-DD */
  day: string
  answers: PollAnswer[]
}

/** Shown to the user as a "datumprikker". */
export interface Poll extends Group {
  /** Earliest first. Empty for someone who is not on the poll. */
  dates: PollDate[]
}

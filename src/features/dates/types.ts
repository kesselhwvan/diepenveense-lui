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

export interface Poll {
  id: string
  name: string
  /** Earliest first. */
  dates: PollDate[]
}

import { useEffect, useState } from 'react'

export interface ExpenseDraft {
  amount: string
  description: string
  payerId: string
  /** YYYY-MM-DD */
  date: string
  /** How many times each person counts. People not listed do not count. */
  times: Record<string, number>
  /** Whether the percentages are used instead. */
  inPercent: boolean
  /** What was typed for each person, such as "33,34". */
  percents: Record<string, string>
  /**
   * The `times` that the percentages were last made from. As long as these stay the same,
   * switching back and forth keeps the percentages that someone typed.
   */
  percentsFrom?: Record<string, number>
  /** The version of the expense that this started from. Empty for a new expense. */
  version?: number
}

/**
 * Keeps a half-typed expense during a reload, such as for an app update. Going
 * to another page or closing the app discards it.
 */
export function useExpenseDraft(id: string, initial: ExpenseDraft) {
  const key = `expense-draft:${id}`
  const [start] = useState(initial)
  const [draft, setDraft] = useState<ExpenseDraft>(() => ({ ...initial, ...readDraft(key) }))

  // Leaving the page runs this clean-up; a reload does not.
  useEffect(() => () => removeDraft(key), [key])

  useEffect(() => {
    if (JSON.stringify(draft) === JSON.stringify(start)) removeDraft(key)
    else keepDraft(id, draft)
  }, [id, key, draft, start])

  return [draft, setDraft] as const
}

/** The form opens with this the next time. */
export function keepDraft(id: string, draft: ExpenseDraft) {
  try {
    sessionStorage.setItem(`expense-draft:${id}`, JSON.stringify(draft))
  } catch {
    // Storage can be full or blocked. The form still works without it.
  }
}

function removeDraft(key: string) {
  try {
    sessionStorage.removeItem(key)
  } catch {
    // Nothing was stored.
  }
}

function readDraft(key: string): Partial<ExpenseDraft> | null {
  try {
    return JSON.parse(sessionStorage.getItem(key) ?? 'null')
  } catch {
    return null
  }
}

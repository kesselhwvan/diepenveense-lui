import { useEffect, useState } from 'react'

export interface ExpenseDraft {
  amount: string
  description: string
  payerId: string
  /** YYYY-MM-DD, or empty while someone is changing it. */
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
}

/**
 * Keeps a half-typed expense on the phone, so an app update or reload does not
 * lose it. With `forgetOnLeave`, going to another page does discard it.
 */
export function useExpenseDraft(id: string, initial: ExpenseDraft, forgetOnLeave: boolean) {
  const key = `expense-draft:${id}`
  const [start] = useState(initial)
  const [draft, setDraft] = useState<ExpenseDraft>(() => ({ ...initial, ...readDraft(key) }))

  // Leaving the page runs this clean-up; a reload does not.
  useEffect(() => {
    if (forgetOnLeave) return () => removeDraft(key)
  }, [key, forgetOnLeave])

  useEffect(() => {
    if (JSON.stringify(draft) === JSON.stringify(start)) return removeDraft(key)
    try {
      localStorage.setItem(key, JSON.stringify(draft))
    } catch {
      // Storage can be full or blocked. The form still works without it.
    }
  }, [key, draft, start])

  return { draft, setDraft, clearDraft: () => removeDraft(key) }
}

function removeDraft(key: string) {
  try {
    localStorage.removeItem(key)
  } catch {
    // Nothing was stored.
  }
}

function readDraft(key: string): Partial<ExpenseDraft> | null {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null')
  } catch {
    return null
  }
}

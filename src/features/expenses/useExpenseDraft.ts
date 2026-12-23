import { useEffect, useState } from 'react'

export interface ExpenseDraft {
  amount: string
  description: string
  payerId: string
  /** How many times each person counts. People not listed count once. */
  times: Record<string, number>
}

/** Keeps a half-typed expense on the phone, so an app update or reload does not lose it. */
export function useExpenseDraft(tripId: string, empty: ExpenseDraft) {
  const key = `expense-draft:${tripId}`
  const [draft, setDraft] = useState<ExpenseDraft>(() => readDraft(key) ?? empty)

  useEffect(() => {
    try {
      if (draft.amount || draft.description || Object.keys(draft.times).length > 0) localStorage.setItem(key, JSON.stringify(draft))
      else localStorage.removeItem(key)
    } catch {
      // Storage can be full or blocked. The form still works without it.
    }
  }, [key, draft])

  function clearDraft() {
    try {
      localStorage.removeItem(key)
    } catch {
      // Nothing was stored.
    }
  }

  return { draft, setDraft, clearDraft }
}

function readDraft(key: string): ExpenseDraft | null {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null')
  } catch {
    return null
  }
}

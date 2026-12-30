import { useEffect, useEffectEvent } from 'react'
import { startEdit, stopEdit } from '../../data/expenses'

// The database lets go after 50 seconds, for a phone that is gone.
const goOnAfter = 20 * 1000

/** Keeps an expense for the current person while the page is open. Tells if someone else has it. */
export function useEditLock(
  expenseId: string | undefined,
  personId: string | undefined,
  onTaken: (editorId: string) => void,
) {
  const tellTaken = useEffectEvent(onTaken)

  useEffect(() => {
    if (!expenseId || !personId) return
    let isOpen = true
    let asked: Promise<unknown> = Promise.resolve()

    async function goOn() {
      if (document.visibilityState !== 'visible') return
      // Without an answer, saving still checks that nobody else changed it.
      const answer = startEdit(expenseId!).catch(() => personId)
      asked = answer
      const editorId = await answer
      if (isOpen && editorId !== personId) tellTaken(editorId!)
    }

    void goOn()
    const timer = window.setInterval(goOn, goOnAfter)
    document.addEventListener('visibilitychange', goOn)
    return () => {
      isOpen = false
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', goOn)
      // Not before the answer, or it would start after it stopped.
      void asked.then(() => stopEdit(expenseId)).catch(() => {})
    }
  }, [expenseId, personId])
}

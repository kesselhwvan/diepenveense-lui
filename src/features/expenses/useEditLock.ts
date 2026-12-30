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

    async function goOn() {
      if (document.visibilityState !== 'visible') return
      // Without an answer, saving still checks that nobody else changed it.
      const editorId = await startEdit(expenseId!).catch(() => personId)
      if (isOpen && editorId !== personId) tellTaken(editorId!)
    }

    void goOn()
    const timer = window.setInterval(goOn, goOnAfter)
    document.addEventListener('visibilitychange', goOn)
    return () => {
      isOpen = false
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', goOn)
      void stopEdit(expenseId).catch(() => {})
    }
  }, [expenseId, personId])
}

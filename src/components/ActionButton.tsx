import { useState } from 'react'
import { ErrorText } from './ErrorText'

interface ActionButtonProps {
  label: string
  look?: 'secondary' | 'danger'
  /** Asked first. Nothing happens if the answer is no. */
  question?: string
  action: () => Promise<void>
  /** Shown if the action fails. */
  errorText: string | ((error: unknown) => string)
}

/** A wide button that does one thing and says so if that fails. */
export function ActionButton({ label, look, question, action, errorText }: ActionButtonProps) {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function run() {
    if (question && !window.confirm(question)) return
    setBusy(true)
    setError('')
    try {
      await action()
    } catch (failure) {
      setError(typeof errorText === 'string' ? errorText : errorText(failure))
    }
    setBusy(false)
  }

  return (
    <>
      <button
        className={look ? `button ${look}` : 'button'}
        type="button"
        disabled={busy}
        onClick={run}
      >
        {label}
      </button>
      <ErrorText text={error} />
    </>
  )
}

import { useState } from 'react'
import { useGoBack } from '../../components/useGoBack'
import { deletePoll } from '../../data/polls'
import type { Poll } from './types'

/** Only for admins. */
export function DeletePollButton({ poll }: { poll: Poll }) {
  const goBack = useGoBack('/dates')
  const [error, setError] = useState('')

  async function remove() {
    const question = `${poll.name} voor altijd verwijderen? Dit kun je niet ongedaan maken.`
    if (!window.confirm(question)) return
    try {
      await deletePoll(poll.id)
      goBack()
    } catch {
      setError('De datumprikker kon niet worden verwijderd. Probeer het opnieuw.')
    }
  }

  return (
    <>
      <button className="button danger" type="button" onClick={remove}>
        Datumprikker verwijderen (admin)
      </button>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </>
  )
}

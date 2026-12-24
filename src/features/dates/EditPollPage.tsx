import { useState, type FormEvent } from 'react'
import { Navigate, useParams } from 'react-router'
import { formatDay } from '../../components/days'
import { Page } from '../../components/Page'
import { plainKeyboard } from '../../components/plainKeyboard'
import { useGoBack } from '../../components/useGoBack'
import { useLoad } from '../../components/useLoad'
import { isCurrentUserAdmin } from '../../data/auth'
import { deletePollDate, getPoll, renamePoll } from '../../data/polls'
import type { Poll } from './types'

/** Only for admins. */
export function EditPollPage() {
  const { pollId = '' } = useParams()
  const loaded = useLoad(() => Promise.all([getPoll(pollId), isCurrentUserAdmin()]), pollId)
  const title = 'Datumprikker bewerken (admin)'
  const back = `/dates/${pollId}`

  if (loaded.status === 'loading') return <Page title={title} back={back} loading />
  if (loaded.status === 'error') {
    return (
      <Page title={title} back={back}>
        <p>Deze datumprikker kon niet worden geladen.</p>
      </Page>
    )
  }

  const [poll, isAdmin] = loaded.data
  if (!poll || !isAdmin) return <Navigate to={back} replace />

  return (
    <Page title={title} back={back}>
      <EditPollForm poll={poll} />
    </Page>
  )
}

function EditPollForm({ poll }: { poll: Poll }) {
  const goBack = useGoBack(`/dates/${poll.id}`)
  const [name, setName] = useState(poll.name)
  const [days, setDays] = useState(poll.dates.map((date) => date.day))
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  async function run(change: () => Promise<void>, done: () => void) {
    setSaving(true)
    setError('')
    try {
      await change()
      done()
    } catch {
      setError('Dat is niet gelukt. Probeer het opnieuw.')
    }
    setSaving(false)
  }

  function save(event: FormEvent) {
    event.preventDefault()
    if (!name.trim()) return setError('Vul een naam in.')
    run(() => renamePoll(poll.id, name.trim()), goBack)
  }

  function removeDate(day: string, label: string) {
    if (!window.confirm(`${label} verwijderen, met alle antwoorden?`)) return
    run(() => deletePollDate(poll.id, day), () =>
      setDays(days.filter((other) => other !== day)),
    )
  }

  return (
    <form className="form" onSubmit={save} noValidate>
      <label>
        Naam
        <input
          {...plainKeyboard}
          maxLength={60}
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
      </label>
      <button className="button" type="submit" disabled={saving}>
        Opslaan
      </button>
      <ul className="list">
        {days.map((day) => {
          const label = formatDay(day, { weekday: 'long', day: 'numeric', month: 'long' })
          return (
            <li key={day} className="list-row">
              <span>{label}</span>
              {days.length > 1 && (
                <button
                  className="text-link"
                  type="button"
                  aria-label={`${label} verwijderen`}
                  disabled={saving}
                  onClick={() => removeDate(day, label)}
                >
                  Verwijderen
                </button>
              )}
            </li>
          )
        })}
      </ul>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </form>
  )
}

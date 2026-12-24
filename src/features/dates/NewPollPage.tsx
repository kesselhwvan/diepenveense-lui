import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { Page } from '../../components/Page'
import { plainKeyboard } from '../../components/plainKeyboard'
import { addPoll } from '../../data/polls'
import { Calendar } from './Calendar'

export function NewPollPage() {
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [days, setDays] = useState<string[]>([])
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  async function save(event: FormEvent) {
    event.preventDefault()
    if (!name.trim()) return setError('Vul een naam in.')
    if (days.length === 0) return setError('Kies minstens één datum.')

    setSaving(true)
    try {
      const pollId = await addPoll(name.trim(), days)
      navigate(`/dates/${pollId}`, { replace: true })
    } catch {
      setError('De datumprikker kon niet worden opgeslagen. Probeer het opnieuw.')
      setSaving(false)
    }
  }

  return (
    <Page title="Nieuwe datumprikker" back="/dates">
      <form className="form" onSubmit={save} noValidate>
        <label>
          Naam
          <input
            autoFocus
            {...plainKeyboard}
            maxLength={60}
            value={name}
            onChange={(event) => {
              setName(event.target.value)
              setError('')
            }}
          />
        </label>
        <fieldset>
          <legend>Welke datums?</legend>
          <Calendar
            selected={days}
            onChange={(changed) => {
              setDays(changed)
              setError('')
            }}
          />
        </fieldset>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <button className="button" type="submit" disabled={saving}>
          Opslaan
        </button>
      </form>
    </Page>
  )
}

import { useState } from 'react'
import { ErrorText } from '../../components/ErrorText'
import { ChooseDates, pendingText } from './ChooseDates'
import { mostChoices, type Choice } from './choices'

interface AddDatesProps {
  taken: Choice[]
  onAdd: (choices: Choice[]) => Promise<void>
}

export function AddDates({ taken, onAdd }: AddDatesProps) {
  const [open, setOpen] = useState(false)
  const [isPending, setIsPending] = useState(false)
  const [choices, setChoices] = useState<Choice[]>([])
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  function close() {
    setOpen(false)
    setChoices([])
    setError('')
  }

  async function add() {
    if (isPending) return setError(pendingText)
    if (choices.length > mostChoices) return setError(tooManyText)
    setSaving(true)
    setError('')
    try {
      await onAdd(choices)
      close()
    } catch {
      setError('Opslaan is niet gelukt. Probeer het opnieuw.')
    }
    setSaving(false)
  }

  if (!open) {
    return (
      <button className="button secondary" type="button" onClick={() => setOpen(true)}>
        Datums toevoegen
      </button>
    )
  }

  return (
    <div className="form add-dates">
      <h2>Datums toevoegen</h2>
      <ChooseDates
        choices={choices}
        taken={taken}
        onChange={setChoices}
        onPending={setIsPending}
      />
      <ErrorText text={error} />
      <button className="button" type="button" disabled={saving || (choices.length === 0 && !isPending)} onClick={add}>
        {choices.length === 0
          ? 'Toevoegen'
          : `${choices.length} ${choices.length === 1 ? 'datum' : 'datums'} toevoegen`}
      </button>
      <button className="button secondary" type="button" onClick={close}>
        Annuleren
      </button>
    </div>
  )
}

export const tooManyText = `Kies hooguit ${mostChoices} datums tegelijk.`

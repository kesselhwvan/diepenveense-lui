import { useState } from 'react'
import { today } from '../../components/days'
import { ErrorText } from '../../components/ErrorText'
import { ChooseDates } from './ChooseDates'
import { chosen, mostChoices, nothingSelected, type Choice } from './choices'

interface AddDatesProps {
  taken: Choice[]
  onAdd: (choices: Choice[]) => Promise<void>
}

export function AddDates({ taken, onAdd }: AddDatesProps) {
  const [open, setOpen] = useState(false)
  const [selection, setSelection] = useState(nothingSelected)
  const choices = chosen(selection, taken, today())
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  function close() {
    setOpen(false)
    setSelection(nothingSelected)
    setError('')
  }

  async function add() {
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
      <ChooseDates selection={selection} taken={taken} onChange={setSelection} />
      <ErrorText text={error} />
      <button className="button" type="button" disabled={saving || choices.length === 0} onClick={add}>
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

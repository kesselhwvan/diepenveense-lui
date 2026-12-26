import { useState } from 'react'
import { Calendar } from '../../components/Calendar'
import { toggleDay } from './polls'

interface AddDatesProps {
  taken: string[]
  /** Returns whether the dates were saved. */
  onAdd: (days: string[]) => Promise<boolean>
}

export function AddDates({ taken, onAdd }: AddDatesProps) {
  const [open, setOpen] = useState(false)
  const [days, setDays] = useState<string[]>([])
  const [saving, setSaving] = useState(false)

  function close() {
    setOpen(false)
    setDays([])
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
      <Calendar selected={days} taken={taken} onPick={(day) => setDays(toggleDay(days, day))} />
      <button
        className="button"
        type="button"
        disabled={saving || days.length === 0}
        onClick={async () => {
          setSaving(true)
          if (await onAdd(days)) close()
          setSaving(false)
        }}
      >
        Toevoegen
      </button>
      <button className="button secondary" type="button" onClick={close}>
        Annuleren
      </button>
    </div>
  )
}

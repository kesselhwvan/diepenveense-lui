import { useState } from 'react'
import { Calendar } from './Calendar'

interface AddDatesProps {
  taken: string[]
  disabled: boolean
  /** Returns whether the dates were saved. */
  onAdd: (days: string[]) => Promise<boolean>
}

export function AddDates({ taken, disabled, onAdd }: AddDatesProps) {
  const [open, setOpen] = useState(false)
  const [days, setDays] = useState<string[]>([])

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
      <Calendar selected={days} taken={taken} onChange={setDays} />
      <button
        className="button"
        type="button"
        disabled={disabled || days.length === 0}
        onClick={async () => {
          if (await onAdd(days)) close()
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

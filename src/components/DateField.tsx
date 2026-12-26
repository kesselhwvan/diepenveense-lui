import { useId, useState } from 'react'
import { Calendar } from './Calendar'
import { formatShortDay } from './days'

interface DateFieldProps {
  label: string
  /** YYYY-MM-DD */
  value: string
  onChange: (day: string) => void
}

/** Shows a date. A tap opens the calendar on a row of its own, and choosing a day closes it. */
export function DateField({ label, value, onChange }: DateFieldProps) {
  const id = useId()
  const [open, setOpen] = useState(false)

  return (
    <>
      <div>
        <span id={`${id}-label`}>{label}</span>
        <button
          className="field-button"
          type="button"
          id={id}
          aria-labelledby={`${id}-label ${id}`}
          aria-expanded={open}
          onClick={() => {
            // An iPhone leaves its keyboard open otherwise, on top of the calendar.
            if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
            setOpen(!open)
          }}
        >
          {formatShortDay(value)}
        </button>
      </div>
      {open && (
        <div className="date-field-calendar">
          <Calendar
            selected={[value]}
            start={value}
            allowPast
            onPick={(day) => {
              onChange(day)
              setOpen(false)
            }}
          />
        </div>
      )}
    </>
  )
}

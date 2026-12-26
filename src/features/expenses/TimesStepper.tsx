interface TimesStepperProps {
  name: string
  times: number
  onChange: (times: number) => void
}

/** Sets how many times someone counts in an expense. Zero means not at all. */
export function TimesStepper({ name, times, onChange }: TimesStepperProps) {
  return (
    <div className="stepper-row">
      <span>{name}</span>
      <div className="stepper" role="group" aria-label={name}>
        <button
          className="negative"
          type="button"
          aria-label={`Minder voor ${name}`}
          disabled={times === 0}
          onClick={() => onChange(times - 1)}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M4 12h16" />
          </svg>
        </button>
        <output>{times}×</output>
        <button
          className="positive"
          type="button"
          aria-label={`Meer voor ${name}`}
          onClick={() => onChange(times + 1)}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M4 12h16M12 4v16" />
          </svg>
        </button>
      </div>
    </div>
  )
}

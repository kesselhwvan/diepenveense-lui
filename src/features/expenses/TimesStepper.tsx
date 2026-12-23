interface TimesStepperProps {
  name: string
  times: number
  onChange: (times: number) => void
}

/** Sets how many times someone counts in an expense. Zero means not at all. */
export function TimesStepper({ name, times, onChange }: TimesStepperProps) {
  return (
    <div className={times === 0 ? 'stepper-row not-sharing' : 'stepper-row'}>
      <span>{name}</span>
      <div className="stepper" role="group" aria-label={name}>
        <button
          type="button"
          aria-label={`Minder voor ${name}`}
          disabled={times === 0}
          onClick={() => onChange(times - 1)}
        >
          −
        </button>
        <output>{times}×</output>
        <button
          type="button"
          aria-label={`Meer voor ${name}`}
          onClick={() => onChange(times + 1)}
        >
          +
        </button>
      </div>
    </div>
  )
}

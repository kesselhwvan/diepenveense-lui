interface SwitchProps {
  /** For screen readers. Leave out inside a label with text. */
  label?: string
  isOn: boolean
  isFixed?: boolean
  onChange: (isOn: boolean) => void
}

export function Switch({ label, isOn, isFixed = false, onChange }: SwitchProps) {
  return (
    <input
      className="toggle"
      type="checkbox"
      role="switch"
      aria-label={label}
      checked={isOn}
      disabled={isFixed}
      onChange={(event) => onChange(event.target.checked)}
    />
  )
}

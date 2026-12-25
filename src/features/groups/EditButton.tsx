import { Link } from 'react-router'

/** A square button with three dots, to the page where the name, people and lock can change. */
export function EditButton({ label, to }: { label: string; to: string }) {
  return (
    <Link className="square-button" to={to} aria-label={label} data-press-now>
      <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <circle cx="5" cy="12" r="2" />
        <circle cx="12" cy="12" r="2" />
        <circle cx="19" cy="12" r="2" />
      </svg>
    </Link>
  )
}

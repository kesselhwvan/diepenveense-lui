import { Link } from 'react-router'

/** The round plus button next to a heading. */
export function NewButton({ to, label }: { to: string; label: string }) {
  return (
    <Link className="round-button" to={to} aria-label={label} data-press-now>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M12 5v14M5 12h14" />
      </svg>
    </Link>
  )
}

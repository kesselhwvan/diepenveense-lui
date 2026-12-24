/** A closed or an open padlock. */
export function LockIcon({ locked }: { locked: boolean }) {
  return (
    <svg
      className={locked ? 'lock-icon locked' : 'lock-icon'}
      viewBox="0 0 24 24"
      role="img"
      aria-label={locked ? 'Gesloten' : 'Open'}
    >
      <rect x="4" y="11" width="16" height="10" rx="2" />
      <path d={locked ? 'M8 11V7a4 4 0 0 1 8 0v4' : 'M8 11V6a4 4 0 0 1 7.7-1.5'} />
    </svg>
  )
}

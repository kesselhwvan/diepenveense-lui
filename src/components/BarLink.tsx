import type { ReactNode } from 'react'
import { Link, useLocation } from 'react-router'
import { useGoBack } from './useGoBack'

// The pages behind the icons in the bar.
const barPaths = ['/access', '/notices', '/settings', '/profile']

interface BarLinkProps {
  path: string
  /** For screen readers. */
  label: string
  /** A red number on the icon. Zero shows nothing. */
  count?: number
  /** The shapes of the icon, in a square of 24 by 24. */
  children: ReactNode
}

/** An icon in the yellow bar that opens a page. A second tap goes back to where you were. */
export function BarLink({ path, label, count = 0, children }: BarLinkProps) {
  const goBack = useGoBack('/')
  const { pathname } = useLocation()
  const isOpen = pathname.startsWith(path)

  return (
    <Link
      className="bar-button"
      to={path}
      // From one icon to the next, so that going back leaves them all.
      replace={barPaths.some((other) => pathname.startsWith(other))}
      aria-label={label}
      aria-current={isOpen ? 'page' : undefined}
      data-press-now
      onClick={(event) => {
        if (!isOpen) return
        event.preventDefault()
        goBack()
      }}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true">
        {children}
      </svg>
      {count > 0 && <span className="count">{count}</span>}
    </Link>
  )
}

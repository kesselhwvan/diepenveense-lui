import { useEffect, useRef, useState, type ReactNode } from 'react'

interface BarMenuProps {
  /** For screen readers. */
  label: string
  /** The shapes of the icon, in a square of 24 by 24. */
  icon: ReactNode
  /** A red number on the icon. Zero shows nothing. */
  count?: number
  /** Only made while the menu is open. */
  children: ReactNode
}

/** An icon in the yellow bar that opens a small menu. Closes with a tap on the icon, a link in it or outside. */
export function BarMenu({ label, icon, count = 0, children }: BarMenuProps) {
  const [open, setOpen] = useState(false)
  const container = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    function closeOutside(event: PointerEvent) {
      if (!container.current?.contains(event.target as Node)) setOpen(false)
    }
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('pointerdown', closeOutside)
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('pointerdown', closeOutside)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [open])

  return (
    <div className="bar-menu-anchor" ref={container}>
      <button
        className="bar-button"
        type="button"
        aria-label={label}
        data-press-now
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          {icon}
        </svg>
        {count > 0 && <span className="count">{count}</span>}
      </button>
      {open && (
        <div
          className="bar-menu"
          onClick={(event) => {
            // The page that opens can be this one, which would leave the menu open.
            if ((event.target as Element).closest('a')) setOpen(false)
          }}
        >
          {children}
        </div>
      )}
    </div>
  )
}

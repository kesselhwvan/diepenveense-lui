import { useEffect, useRef, useState, type ReactNode } from 'react'

interface BarMenuProps {
  /** For screen readers. */
  label: string
  /** The shapes of the icon, in a square of 24 by 24. */
  icon: ReactNode
  /** Only made while the menu is open. */
  children: ReactNode
}

/** An icon in the yellow bar that opens a small menu. Closes with a tap on the icon or outside. */
export function BarMenu({ label, icon, children }: BarMenuProps) {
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
      </button>
      {open && <div className="bar-menu">{children}</div>}
    </div>
  )
}

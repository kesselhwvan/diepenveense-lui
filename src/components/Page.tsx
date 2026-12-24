import type { ReactNode } from 'react'
import { AppBar } from './AppBar'

interface PageProps {
  title: string
  /** Leaves the title to screen readers, for pages that need no visible title. */
  hideTitle?: boolean
  /** A muted line below the title. */
  subtitle?: string
  /** Address of the page this one was opened from. */
  back?: string
  /** Links or buttons at the top right, next to the title. */
  action?: ReactNode
  /** Leaves out the bar at the top, for when nobody is logged in. */
  hideBar?: boolean
  /** Shows that the content is on its way. */
  loading?: boolean
  children?: ReactNode
}

export function Page({
  title,
  hideTitle,
  subtitle,
  back,
  action,
  hideBar,
  loading,
  children,
}: PageProps) {
  return (
    <>
      {!hideBar && <AppBar back={back} />}
      <main className="page">
        <header className={hideTitle ? 'visually-hidden' : 'page-header'}>
          <div className="title-row">
            <h1>{title}</h1>
            {action}
          </div>
          {subtitle && <p>{subtitle}</p>}
        </header>
        {loading && <p>Laden…</p>}
        {children}
      </main>
    </>
  )
}

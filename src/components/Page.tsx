import { useSyncExternalStore, type ReactNode } from 'react'
import { isOffline, subscribeOffline } from '../data/store'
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
  /** Keeps the title and the action in view while scrolling. */
  stickyTitle?: boolean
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
  stickyTitle,
  hideBar,
  loading,
  children,
}: PageProps) {
  const offline = useSyncExternalStore(subscribeOffline, isOffline)

  return (
    <>
      {!hideBar && <AppBar back={back} />}
      <main className="page">
        <header
          className={hideTitle ? 'visually-hidden' : `page-header ${stickyTitle ? 'sticky' : ''}`}
        >
          <div className="title-row">
            <h1>{title}</h1>
            {action}
          </div>
          {subtitle && <p>{subtitle}</p>}
        </header>
        {offline && !hideBar && (
          <p className="offline" role="status">
            Geen verbinding. Je ziet misschien oude gegevens.
          </p>
        )}
        {loading && <p>Laden…</p>}
        {children}
      </main>
    </>
  )
}

import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { useGoBack } from './useGoBack'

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
  /** A button in the middle of the bottom of the screen. */
  bottomAction?: ReactNode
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
  bottomAction,
  loading,
  children,
}: PageProps) {
  const goBack = useGoBack(back ?? '/')

  return (
    <>
      <main className={bottomAction ? 'page above-bottom-bar' : 'page'}>
        {back && (
          <Link
            className="text-link back-link"
            to={back}
            onClick={(event) => {
              event.preventDefault()
              goBack()
            }}
          >
            ‹ Terug
          </Link>
        )}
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
      {bottomAction && <div className="bottom-bar">{bottomAction}</div>}
    </>
  )
}

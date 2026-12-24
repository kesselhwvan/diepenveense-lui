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
  /** A button at the bottom left, for pages without a way back. */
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
  const hasBottomBar = Boolean(back || bottomAction)

  return (
    <>
      <main className={hasBottomBar ? 'page above-bottom-bar' : 'page'}>
        <header className={hideTitle ? 'visually-hidden' : 'page-header'}>
          <div className="page-title">
            <h1>{title}</h1>
            {subtitle && <p>{subtitle}</p>}
          </div>
          {action}
        </header>
        {loading && <p>Laden…</p>}
        {children}
      </main>
      {hasBottomBar && (
        <div className="bottom-bar">
          <div>
            {back && (
              <Link
                className="text-link"
                to={back}
                onClick={(event) => {
                  event.preventDefault()
                  goBack()
                }}
              >
                ‹ Terug
              </Link>
            )}
            {bottomAction}
          </div>
        </div>
      )}
    </>
  )
}

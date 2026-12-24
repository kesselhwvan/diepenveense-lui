import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { useGoBack } from './useGoBack'

interface PageProps {
  title: string
  /** Leaves the title to screen readers, for pages that need no visible title. */
  hideTitle?: boolean
  /** Address of the page this one was opened from. */
  back?: string
  /** A link or button at the top right. */
  action?: ReactNode
  /** Shows that the content is on its way. */
  loading?: boolean
  children?: ReactNode
}

export function Page({ title, hideTitle, back, action, loading, children }: PageProps) {
  const goBack = useGoBack(back ?? '/')

  return (
    <main className="page">
      {(back || action) && (
        <div className="top-bar">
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
          {action && <div className="top-bar-action">{action}</div>}
        </div>
      )}
      <h1 className={hideTitle ? 'visually-hidden' : undefined}>{title}</h1>
      {loading && <p>Laden…</p>}
      {children}
    </main>
  )
}

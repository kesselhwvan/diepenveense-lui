import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { useGoBack } from './useGoBack'

interface PageProps {
  title: string
  /** The page this one was opened from. */
  back?: { to: string; label: string }
  /** Shows that the content is on its way. */
  loading?: boolean
  children?: ReactNode
}

export function Page({ title, back, loading, children }: PageProps) {
  const goBack = useGoBack(back?.to ?? '/')

  return (
    <main className="page">
      {back && (
        <Link
          className="back-link"
          to={back.to}
          onClick={(event) => {
            event.preventDefault()
            goBack()
          }}
        >
          ‹ {back.label}
        </Link>
      )}
      <h1>{title}</h1>
      {loading && <p>Laden…</p>}
      {children}
    </main>
  )
}

import type { ReactNode } from 'react'
import { Link } from 'react-router'

interface PageProps {
  title: string
  back?: { to: string; label: string }
  children: ReactNode
}

export function Page({ title, back, children }: PageProps) {
  return (
    <main className="page">
      {back && (
        <Link className="back-link" to={back.to}>
          ‹ {back.label}
        </Link>
      )}
      <h1>{title}</h1>
      {children}
    </main>
  )
}

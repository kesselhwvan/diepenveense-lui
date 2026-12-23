import type { ReactNode } from 'react'
import { Link } from 'react-router'

export interface Crumb {
  to: string
  label: string
}

interface PageProps {
  title: string
  /** The pages above this one, shown as links before the title. */
  trail?: Crumb[]
  children?: ReactNode
}

export function Page({ title, trail = [], children }: PageProps) {
  return (
    <main className="page">
      <header className="trail">
        {trail.map((crumb) => (
          <span key={crumb.to} className="crumb">
            <Link to={crumb.to}>{crumb.label}</Link>
            <span aria-hidden="true">›</span>
          </span>
        ))}
        <h1>{title}</h1>
      </header>
      {children}
    </main>
  )
}

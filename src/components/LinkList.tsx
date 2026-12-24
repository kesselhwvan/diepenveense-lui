import type { ReactNode } from 'react'
import { Link } from 'react-router'

export interface LinkListItem {
  to: string
  title: string
  subtitle: string
  /** A second line below the subtitle. */
  detail?: string
  icon?: ReactNode
}

export function LinkList({ items }: { items: LinkListItem[] }) {
  return (
    <ul className="list">
      {items.map((item) => (
        <li key={item.to}>
          <Link className="list-row" to={item.to}>
            <span className="list-row-text">
              <strong>{item.title}</strong>
              <small>{item.subtitle}</small>
              {item.detail && <small>{item.detail}</small>}
            </span>
            {item.icon}
            <span aria-hidden="true">›</span>
          </Link>
        </li>
      ))}
    </ul>
  )
}

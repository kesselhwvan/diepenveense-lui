import { Link } from 'react-router'

export interface LinkListItem {
  to: string
  title: string
  subtitle: string
}

export function LinkList({ items }: { items: LinkListItem[] }) {
  return (
    <ul className="list">
      {items.map((item) => (
        <li key={item.to}>
          <Link className="list-row" to={item.to}>
            <span>
              <strong>{item.title}</strong>
              <small>{item.subtitle}</small>
            </span>
            <span aria-hidden="true">›</span>
          </Link>
        </li>
      ))}
    </ul>
  )
}

import { Link } from 'react-router'

const tabs = [
  { path: undefined, name: 'Transacties' },
  { path: 'balance', name: 'Balans' },
  { path: 'settlement', name: 'Verrekening' },
]

/** The three parts of a list. The back arrow leaves the list, whatever tab is open. */
export function TripTabs({ tripId, current }: { tripId: string; current?: string }) {
  return (
    <nav className="tabs">
      {tabs.map(({ path, name }) => (
        <Link
          key={name}
          to={path ? `/expenses/${tripId}/${path}` : `/expenses/${tripId}`}
          replace
          aria-current={path === current ? 'page' : undefined}
          data-press-now
        >
          {name}
        </Link>
      ))}
    </nav>
  )
}

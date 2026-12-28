import { Link } from 'react-router'

interface TabsProps {
  tabs: { name: string; path: string }[]
  /** The path of the open one. */
  current: string
}

/** The parts of a page. The back arrow leaves the page, whatever tab is open. */
export function Tabs({ tabs, current }: TabsProps) {
  return (
    <nav className="tabs">
      {tabs.map(({ name, path }) => (
        <Link
          key={path}
          to={path}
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

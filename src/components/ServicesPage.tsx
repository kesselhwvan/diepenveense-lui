import { useEffect } from 'react'
import { Link } from 'react-router'
import { access } from '../data/people'
import { services } from '../services'
import { saveSnapshot } from '../snapshot'
import { Page } from './Page'
import { useStore } from './useStore'

export function ServicesPage() {
  const rights = useStore(access).data?.you?.rights
  // Until the rights are known, everything shows: almost everyone can use everything.
  const allowed = services.filter((service) => rights?.[service.path] !== false)
  const count = allowed.length

  useEffect(() => {
    // Also without access: then there is nothing to load, which clears what the phone remembers.
    services.forEach((service) => void service.preload())
    saveSnapshot()
  }, [count])

  return (
    <Page title="Start" hideTitle>
      <nav className="services">
        {count === 0 && <p>Je hebt op dit moment nergens toegang toe.</p>}
        {allowed.map((service) => (
          <Link
            key={service.path}
            className="service"
            to={`/${service.path}`}
            data-press-now
          >
            {service.name}
            <span aria-hidden="true">›</span>
          </Link>
        ))}
      </nav>
    </Page>
  )
}

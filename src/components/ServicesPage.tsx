import { useEffect } from 'react'
import { Link } from 'react-router'
import { access, canUse } from '../data/people'
import { services } from '../services'
import { saveSnapshot } from '../snapshot'
import { LogoPage } from './LogoPage'
import { PushQuestion } from './PushQuestion'
import { useStore } from './useStore'

export function ServicesPage() {
  const { data } = useStore(access)
  const allowed = services.filter((service) => canUse(data, service.path))
  const count = allowed.length

  useEffect(() => {
    // Also without access: then there is nothing to load, which clears what the phone remembers.
    services.forEach((service) => void service.preload())
    saveSnapshot()
  }, [count])

  return (
    <LogoPage title="Start" hideTitle>
      <PushQuestion />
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
    </LogoPage>
  )
}

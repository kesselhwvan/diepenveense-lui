import { useEffect } from 'react'
import { Link } from 'react-router'
import { services } from '../services'
import { saveSnapshot } from '../snapshot'
import { Page } from './Page'

export function ServicesPage() {
  useEffect(() => {
    services.forEach((service) => void service.preload())
    saveSnapshot()
  }, [])

  return (
    <Page title="Start" hideTitle>
      <nav className="services">
        {services.map((service) => (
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

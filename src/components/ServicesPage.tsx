import { Link } from 'react-router'
import { services } from '../services'
import { Page } from './Page'

export function ServicesPage() {
  return (
    <Page title="Start" hideTitle>
      <nav className="services">
        {services.map((service) => (
          <Link key={service.path} className="service" to={`/${service.path}`}>
            {service.name}
            <span aria-hidden="true">›</span>
          </Link>
        ))}
      </nav>
    </Page>
  )
}

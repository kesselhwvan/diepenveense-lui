import { Link } from 'react-router'
import { logOut } from '../data/auth'
import { services } from '../services'
import { LogoPage } from './LogoPage'

export function ServicesPage() {
  return (
    <LogoPage
      title="Start"
      hideTitle
      action={
        <button className="text-link" type="button" onClick={logOut}>
          Uitloggen
        </button>
      }
    >
      <nav className="services">
        {services.map((service) => (
          <Link key={service.path} className="service" to={`/${service.path}`}>
            {service.name}
            <span aria-hidden="true">›</span>
          </Link>
        ))}
      </nav>
    </LogoPage>
  )
}

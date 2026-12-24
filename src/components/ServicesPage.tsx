import { Link } from 'react-router'
import { logOut } from '../data/auth'
import { services } from '../services'
import { LogoCredit } from './LogoCredit'
import { Page } from './Page'

export function ServicesPage() {
  return (
    <Page
      title="Start"
      hideTitle
      action={
        <button className="text-link" type="button" onClick={logOut}>
          Uitloggen
        </button>
      }
    >
      <img className="logo" src={`${import.meta.env.BASE_URL}logo.webp`} alt="Diepenveense Lui" />
      <nav className="services">
        {services.map((service) => (
          <Link key={service.path} className="service" to={`/${service.path}`}>
            {service.name}
            <span aria-hidden="true">›</span>
          </Link>
        ))}
      </nav>
      <LogoCredit />
    </Page>
  )
}

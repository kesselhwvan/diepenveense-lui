import { logOut } from '../data/auth'
import { services } from '../services'
import { LinkList } from './LinkList'
import { Page } from './Page'

export function ServicesPage() {
  return (
    <Page title="Diensten">
      <LinkList
        items={services.map((service) => ({
          to: `/${service.path}`,
          title: service.name,
          subtitle: service.description,
        }))}
      />
      <button className="text-link" type="button" onClick={logOut}>
        Uitloggen
      </button>
    </Page>
  )
}

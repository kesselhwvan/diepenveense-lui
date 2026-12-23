import { services } from '../services'
import { LinkList } from './LinkList'
import { Page } from './Page'

export function ServicesPage() {
  return (
    <Page title="Services">
      <LinkList
        items={services.map((service) => ({
          to: `/${service.path}`,
          title: service.name,
          subtitle: service.description,
        }))}
      />
    </Page>
  )
}

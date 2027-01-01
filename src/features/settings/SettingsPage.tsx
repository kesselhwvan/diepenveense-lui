import { useParams } from 'react-router'
import { Page } from '../../components/Page'
import { Tabs } from '../../components/Tabs'
import { AppInfo } from './AppInfo'
import { PushSettings } from './PushSettings'

export function SettingsPage() {
  const isApp = useParams().tab === 'app'
  return (
    <Page title="Instellingen" hideTitle back="/">
      <Tabs
        tabs={[
          { name: 'Pushmeldingen', path: '/settings' },
          { name: 'App', path: '/settings/app' },
        ]}
        current={isApp ? '/settings/app' : '/settings'}
      />
      {isApp ? <AppInfo /> : <PushSettings />}
    </Page>
  )
}

import { Navigate, useParams } from 'react-router'
import { Page } from '../../components/Page'
import { Switch } from '../../components/Switch'
import { Tabs } from '../../components/Tabs'
import { useStore } from '../../components/useStore'
import {
  access,
  setAccess,
  setServiceEnabled,
  type Access,
  type PersonAccess,
  type Right,
  type ServicePath,
} from '../../data/people'
import { services } from '../../services'
import { PushKinds } from './PushKinds'

/** Only for admins: who can use what, and which push notifications the app sends. */
export function AccessPage() {
  const { data, failed, isLatest } = useStore(access)
  const isAdmin = data?.you?.rights.admin
  const isPush = useParams().tab === 'push'

  if (data && !isAdmin && isLatest) return <Navigate to="/" replace />
  return (
    <Page title="Toegang" hideTitle back="/" loading={!data && !failed}>
      {failed && <p>De mensen konden niet worden geladen.</p>}
      {data && isAdmin && (
        <>
          <Tabs
            tabs={[
              { name: 'Toegang', path: '/access' },
              { name: 'Meldingen', path: '/access/push' },
            ]}
            current={isPush ? '/access/push' : '/access'}
          />
          {isPush ? <PushKinds /> : <AccessTable data={data} />}
        </>
      )}
    </Page>
  )
}

function AccessTable({ data: { people, you, enabled } }: { data: Access }) {
  return (
    <table className="access">
      <thead>
        <tr>
          <th scope="col">Naam</th>
          <th scope="col">Admin</th>
          {services.map(({ path, name }) => (
            <th key={path} scope="col">
              {name}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        <tr>
          <th scope="row">
            <strong>Iedereen</strong>
          </th>
          <td />
          {services.map((service) => (
            <td key={service.path}>
              <Switch
                label={`${service.name} voor iedereen`}
                isOn={isOnForEveryone(service.path, people, enabled)}
                onChange={(isOn) => void save(setServiceEnabled(service.path, isOn))}
              />
            </td>
          ))}
        </tr>
        {people.map((person) => (
          <tr key={person.id}>
            <th scope="row">
              {person.name}
              {person.id === you?.id && ' (jij)'}
            </th>
            <td>
              <Switch
                label={`Admin voor ${person.name}`}
                isOn={person.rights.admin}
                isFixed={person.isOwner || !you?.isOwner}
                onChange={(isOn) => change(person, 'admin', isOn)}
              />
            </td>
            {services.map(({ path, name }) => (
              <td key={path}>
                <Switch
                  label={`${name} voor ${person.name}`}
                  isOn={person.isOwner || person.rights[path]}
                  isFixed={person.isOwner}
                  onChange={(isOn) => change(person, path, isOn)}
                />
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  )
}

/** If people differ, the switch stays where it was, so the next tap moves everyone to the other side. */
function isOnForEveryone(
  path: ServicePath,
  people: PersonAccess[],
  enabled: ServicePath[],
): boolean {
  const others = people.filter((person) => !person.isOwner)
  const on = others.filter((person) => person.rights[path]).length
  if (others.length > 0 && (on === 0 || on === others.length)) return on > 0
  return enabled.includes(path)
}

function change(person: PersonAccess, right: Right, isOn: boolean) {
  const question = `${person.name} admin maken? Een admin kan alles zien, wijzigen en verwijderen.`
  if (right === 'admin' && isOn && !window.confirm(question)) return
  void save(setAccess(person.id, right, isOn))
}

async function save(change: Promise<void>) {
  try {
    await change
  } catch {
    window.alert('Dat is niet gelukt. Probeer het opnieuw.')
  }
}

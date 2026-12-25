import { Navigate } from 'react-router'
import { Page } from '../../components/Page'
import { useStore } from '../../components/useStore'
import {
  access,
  setAccess,
  setServiceEnabled,
  type Access,
  type PersonAccess,
  type Right,
} from '../../data/people'
import { services, type Service } from '../../services'

/** Only for admins: who is an admin and who can use which service. */
export function AccessPage() {
  const { data, failed, isLatest } = useStore(access)
  const isAdmin = data?.you?.rights.admin

  if (data && !isAdmin && isLatest) return <Navigate to="/" replace />
  return (
    <Page title="Toegang" hideTitle back="/" loading={!data && !failed}>
      {failed && <p>De mensen konden niet worden geladen.</p>}
      {data && isAdmin && <AccessTable data={data} />}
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
                isOn={enabled.includes(service.path)}
                onChange={(isOn) => changeForEveryone(service, isOn)}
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
                  // Off for everyone is off here too. What was chosen comes back with the service.
                  isOn={person.isOwner || (person.rights[path] && enabled.includes(path))}
                  isFixed={person.isOwner}
                  onChange={(isOn) => {
                    if (enabled.includes(path)) change(person, path, isOn)
                    else window.alert(`${name} staat uit voor iedereen. Zet dat eerst aan.`)
                  }}
                />
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  )
}

interface SwitchProps {
  /** For screen readers. */
  label: string
  isOn: boolean
  isFixed?: boolean
  onChange: (isOn: boolean) => void
}

function Switch({ label, isOn, isFixed = false, onChange }: SwitchProps) {
  return (
    <input
      type="checkbox"
      role="switch"
      aria-label={label}
      checked={isOn}
      disabled={isFixed}
      onChange={(event) => onChange(event.target.checked)}
    />
  )
}

function change(person: PersonAccess, right: Right, isOn: boolean) {
  const question = `${person.name} admin maken? Een admin kan alles zien, wijzigen en verwijderen.`
  if (right === 'admin' && isOn && !window.confirm(question)) return
  void save(setAccess(person.id, right, isOn))
}

function changeForEveryone({ path, name }: Service, isOn: boolean) {
  if (!isOn && !window.confirm(`${name} voor iedereen uitzetten?`)) return
  void save(setServiceEnabled(path, isOn))
}

async function save(change: Promise<void>) {
  try {
    await change
  } catch {
    window.alert('Dat is niet gelukt. Probeer het opnieuw.')
  }
}

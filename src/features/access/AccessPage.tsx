import { Navigate } from 'react-router'
import { Page } from '../../components/Page'
import { useStore } from '../../components/useStore'
import { access, setAccess, type PersonAccess, type Right } from '../../data/people'
import { services } from '../../services'

const columns: { right: Right; name: string }[] = [
  { right: 'admin', name: 'Admin' },
  ...services.map(({ path, name }) => ({ right: path, name })),
]

/** Only for admins: who is an admin and who can use which service. */
export function AccessPage() {
  const { data, failed, isLatest } = useStore(access)

  if (data && !data.you?.rights.admin && isLatest) return <Navigate to="/" replace />
  return (
    <Page title="Toegang" hideTitle back="/" loading={!data && !failed}>
      {failed && <p>De mensen konden niet worden geladen.</p>}
      {data?.you?.rights.admin && (
        <table className="access">
          <thead>
            <tr>
              <th scope="col">Naam</th>
              {columns.map(({ right, name }) => (
                <th key={right} scope="col">
                  {name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.people.map((person) => (
              <tr key={person.id}>
                <th scope="row">
                  {person.name}
                  {person.id === data.you?.id && ' (jij)'}
                </th>
                {columns.map(({ right, name }) => (
                  <td key={right}>
                    <input
                      type="checkbox"
                      role="switch"
                      aria-label={`${name} voor ${person.name}`}
                      checked={person.rights[right]}
                      disabled={person.isOwner || (right === 'admin' && !data.you?.isOwner)}
                      onChange={(event) => change(person, right, event.target.checked)}
                    />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Page>
  )
}

async function change(person: PersonAccess, right: Right, allowed: boolean) {
  const question = `${person.name} admin maken? Een admin kan alles zien, wijzigen en verwijderen.`
  if (right === 'admin' && allowed && !window.confirm(question)) return
  try {
    await setAccess(person.id, right, allowed)
  } catch {
    window.alert('Dat is niet gelukt. Probeer het opnieuw.')
  }
}

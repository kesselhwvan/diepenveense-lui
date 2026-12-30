import { Switch } from '../../components/Switch'
import { useStore } from '../../components/useStore'
import type { ServicePath } from '../../data/people'
import { pushKinds, setPushKind, type PushKind } from '../../data/push'
import { services } from '../../services'

const kinds: Record<ServicePath, { kind: PushKind; name: string; receiver: string }[]> = {
  expenses: [
    { kind: 'added_trip', name: 'Toegevoegd aan een lijst', receiver: 'Aan wie is toegevoegd' },
    { kind: 'ready', name: 'Iedereen is klaar', receiver: 'Aan iedereen op de lijst' },
    { kind: 'settled', name: 'Lijst verrekend', receiver: 'Aan iedereen op de lijst' },
    { kind: 'expense', name: 'Nieuwe uitgave', receiver: 'Aan wie meebetaalt' },
  ],
  dates: [
    { kind: 'added_poll', name: 'Toegevoegd aan een datumprikker', receiver: 'Aan wie is toegevoegd' },
    { kind: 'picked', name: 'Datum geprikt', receiver: 'Aan iedereen op de datumprikker' },
  ],
}

/** Which kinds of push notifications the app sends, to everyone who has them on. */
export function PushKinds() {
  const { data, failed } = useStore(pushKinds)
  if (!data) return <p>{failed ? 'De instellingen konden niet worden geladen.' : 'Laden…'}</p>

  async function change(kind: PushKind, isOn: boolean) {
    try {
      await setPushKind(kind, isOn)
    } catch {
      window.alert('Dat is niet gelukt. Probeer het opnieuw.')
    }
  }

  return (
    <>
      <p>Wat stuurt de app als pushmelding?</p>
      {services.map(({ path, name: service }) => (
        <section key={path}>
          <h2 className="small-heading">{service}</h2>
          <ul className="push-kinds">
            {kinds[path].map(({ kind, name, receiver }) => (
              <li key={kind}>
                <label>
                  <span>
                    {name}
                    <small>{receiver}</small>
                  </span>
                  <Switch isOn={data.includes(kind)} onChange={(isOn) => change(kind, isOn)} />
                </label>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  )
}

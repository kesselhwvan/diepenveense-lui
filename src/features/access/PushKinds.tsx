import { Switch } from '../../components/Switch'
import { useStore } from '../../components/useStore'
import { pushKinds, setPushKind, type PushKind } from '../../data/push'

const kinds: { kind: PushKind; name: string; receiver: string }[] = [
  { kind: 'added_trip', name: 'Toegevoegd aan een lijst', receiver: 'Aan wie is toegevoegd' },
  { kind: 'added_poll', name: 'Toegevoegd aan een datumprikker', receiver: 'Aan wie is toegevoegd' },
  { kind: 'picked', name: 'Datum geprikt', receiver: 'Aan iedereen op de datumprikker' },
  { kind: 'ready', name: 'Iedereen is klaar', receiver: 'Aan iedereen op de lijst' },
  { kind: 'settled', name: 'Lijst verrekend', receiver: 'Aan iedereen op de lijst' },
  { kind: 'expense', name: 'Nieuwe uitgave', receiver: 'Aan wie meebetaalt' },
]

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
      <ul className="push-kinds">
        {kinds.map(({ kind, name, receiver }) => (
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
    </>
  )
}

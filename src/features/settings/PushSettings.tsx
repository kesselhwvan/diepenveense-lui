import { useState } from 'react'
import { Switch } from '../../components/Switch'
import { askForPush, usePush } from '../../components/usePush'
import { useStore } from '../../components/useStore'
import { access, canUse, type ServicePath } from '../../data/people'
import { pushKinds, setPushKind, turnOffPush, type PushKind, type PushState } from '../../data/push'
import { services } from '../../services'

const kinds: Record<ServicePath, { kind: PushKind; name: string; about: string }[]> = {
  expenses: [
    { kind: 'settled', name: 'Lijst verrekend', about: 'Met wat jij betaalt of terugkrijgt' },
    { kind: 'added_trip', name: 'Toegevoegd aan een lijst', about: 'Als iemand jou toevoegt' },
    { kind: 'ready', name: 'Iedereen is klaar', about: 'Dan kunnen jullie verrekenen' },
    { kind: 'expense', name: 'Nieuwe uitgave', about: 'Als jij meebetaalt' },
  ],
  dates: [
    { kind: 'picked', name: 'Datum geprikt', about: 'De definitieve datum staat vast' },
    { kind: 'added_poll', name: 'Toegevoegd aan een datumprikker', about: 'Als iemand jou toevoegt' },
  ],
}

const stateTexts: Record<PushState, string> = {
  unknown: 'Laden…',
  unavailable: 'Kan niet in deze browser, of je hebt geen verbinding',
  install: 'Zet de app op je beginscherm om pushmeldingen te krijgen',
  blocked: 'Je telefoon houdt ze tegen. Zet ze eerst aan in de instellingen van je telefoon, bij Meldingen.',
  off: 'Staan uit op deze telefoon',
  on: 'Staan aan op deze telefoon',
}

/** Push notifications on or off for this phone, and which ones this person wants on all their phones. */
export function PushSettings() {
  const { state } = usePush()
  const { data: chosen, failed } = useStore(pushKinds)
  const { data: rights } = useStore(access)
  const [busy, setBusy] = useState(false)
  const canChange = state === 'on' || state === 'off' || state === 'blocked'

  async function changeAll(isOn: boolean) {
    setBusy(true)
    if (isOn) await askForPush()
    else await turnOffPush().catch(() => window.alert('Uitzetten is niet gelukt. Probeer het opnieuw.'))
    setBusy(false)
  }

  async function change(kind: PushKind, isOn: boolean) {
    try {
      await setPushKind(kind, isOn)
    } catch {
      window.alert('Dat is niet gelukt. Probeer het opnieuw.')
    }
  }

  return (
    <>
      <label className="card">
        <span>
          <strong>Pushmeldingen</strong>
          <small className={state === 'blocked' ? 'negative' : undefined}>
            {state === 'on' && chosen?.length === 0
              ? 'Staan aan. Kies hieronder waarvan.'
              : stateTexts[state]}
          </small>
        </span>
        <Switch isOn={state === 'on'} isFixed={busy || !canChange} onChange={changeAll} />
      </label>
      {failed && <p>Je keuzes konden niet worden geladen.</p>}
      {services
        .filter(({ path }) => canUse(rights, path))
        .map(({ path, name: service }) => (
          <section key={path}>
            <h2 className="small-heading">{service}</h2>
            <ul className="push-kinds">
              {kinds[path].map(({ kind, name, about }) => (
                <li key={kind}>
                  <label>
                    <span>
                      {name}
                      <small>{about}</small>
                    </span>
                    <Switch
                      isOn={chosen?.includes(kind) ?? false}
                      isFixed={state !== 'on' || !chosen}
                      onChange={(isOn) => change(kind, isOn)}
                    />
                  </label>
                </li>
              ))}
            </ul>
          </section>
        ))}
    </>
  )
}

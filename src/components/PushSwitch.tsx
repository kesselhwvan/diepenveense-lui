import { useState } from 'react'
import { turnOffPush } from '../data/push'
import { Switch } from './Switch'
import { askForPush, usePush } from './usePush'

/** Turns push notifications on or off for this phone, or says what is in the way. */
export function PushSwitch() {
  const { state } = usePush()
  const [busy, setBusy] = useState(false)
  if (state === 'unknown' || state === 'unavailable') return null
  if (state === 'install') {
    return (
      <p>
        <small>Zet de app op je beginscherm om pushmeldingen te krijgen.</small>
      </p>
    )
  }

  async function change(isOn: boolean) {
    setBusy(true)
    if (isOn) await askForPush()
    else await turnOffPush().catch(() => window.alert('Uitzetten is niet gelukt. Probeer het opnieuw.'))
    setBusy(false)
  }

  return (
    <label>
      Pushmeldingen
      <Switch isOn={state === 'on'} isFixed={busy} onChange={change} />
    </label>
  )
}

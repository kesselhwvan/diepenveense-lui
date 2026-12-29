import { useEffect, useSyncExternalStore } from 'react'
import { checkPush, getPushState, hasDeclinedPush, subscribePush, turnOnPush } from '../data/push'

/** How push notifications are on this phone. Looks again when it opens. */
export function usePush() {
  const state = useSyncExternalStore(subscribePush, getPushState)
  const hasDeclined = useSyncExternalStore(subscribePush, hasDeclinedPush)
  useEffect(() => void checkPush(), [])
  return { state, hasDeclined }
}

/** Turns it on and says so if that does not work. Only right after a tap. */
export async function askForPush() {
  try {
    if ((await turnOnPush()) === 'blocked') {
      window.alert('Meldingen staan uit in de instellingen van je telefoon. Zet ze daar aan.')
    }
  } catch {
    window.alert('Aanzetten is niet gelukt. Probeer het opnieuw.')
  }
}

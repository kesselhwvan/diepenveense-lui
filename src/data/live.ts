/**
 * Hears it when someone else changes something, so an open page shows it at once.
 * The signal says only that something changed; the stores then get the latest data.
 * See `private.tell_changed` in the database.
 */
import { renewStores, setLive } from './store'
import { appId, openRealtime } from './supabase'

// The first page goes before the connection.
const startDelay = 1000
// Several changes shortly after each other need the latest data only once.
const gatherTime = 50

/** Listens while the app is on the screen. Returns a stop function. */
export function startLive(): () => void {
  let disconnect: (() => void) | undefined
  let starting: number | undefined
  let renewing: number | undefined

  function renewSoon() {
    window.clearTimeout(renewing)
    renewing = window.setTimeout(renewStores, gatherTime)
  }

  async function connect() {
    let isStopped = false
    let close: (() => void) | undefined
    disconnect = () => {
      isStopped = true
      close?.()
    }
    try {
      const client = await openRealtime()
      if (isStopped) return client.disconnect()
      close = () => client.disconnect()
      client
        .channel('changes', { config: { private: true } })
        .on('broadcast', { event: 'changed' }, ({ payload }) => {
          // Only now is it certain that signals arrive, which one of your own also shows.
          setLive(true)
          // The store that made the change gets the latest data itself.
          if (payload?.by !== appId) renewSoon()
        })
        // Something can have changed just before, also when a lost connection is back.
        .subscribe((status) => {
          if (isStopped) return
          if (status === 'SUBSCRIBED') renewSoon()
          else setLive(false)
        })
    } catch {
      // The app also works without it: every page gets the latest data when it opens.
    }
  }

  function stop() {
    setLive(false)
    window.clearTimeout(starting)
    window.clearTimeout(renewing)
    disconnect?.()
    disconnect = undefined
  }

  // A phone cuts the connection of an app in the background, often without telling.
  function update() {
    stop()
    if (document.visibilityState === 'visible') starting = window.setTimeout(connect, startDelay)
  }

  update()
  document.addEventListener('visibilitychange', update)
  return () => {
    document.removeEventListener('visibilitychange', update)
    stop()
  }
}

/**
 * Keeps the installed app up to date. The service worker (see vite.config.ts)
 * stores a new version as soon as it finds one; the page has to load again to
 * show it. On a phone the app often only wakes up instead of starting, so this
 * also looks for a new version when someone returns to the app.
 */

const longestDownload = 30 * 1000

let registration: ServiceWorkerRegistration | undefined
// Someone who asks for the new version does not want to wait for an open form.
let isAskedFor = false
// A newer version is ready, but this page still shows the old one, because of an open form.
let isOutdated = false

export async function startUpdates() {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return

  // Without a controller this is the first visit, which already has the latest version.
  let isFirst = !navigator.serviceWorker.controller
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!isFirst) {
      isOutdated = true
      reloadWhenPossible()
    }
    isFirst = false
  })

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') registration?.update().catch(() => {})
  })

  try {
    registration = await navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`)
  } catch {
    // The app also works without it, but only with a connection.
  }
}

/** Waits until no form is open, so nobody loses what they are typing. */
function reloadWhenPossible() {
  if (document.querySelector('.form') && !isAskedFor) window.setTimeout(reloadWhenPossible, 1000)
  else window.location.reload()
}

/**
 * Looks whether this is the latest version. If not, the new one is on its way and shows by
 * itself, unless a form is open. Fails without a connection.
 */
export async function isLatestVersion(): Promise<boolean> {
  if (!navigator.onLine) throw new Error('No connection.')
  await registration?.update()
  return !isOutdated && !registration?.installing && !registration?.waiting
}

/**
 * Looks for a new version now. If there is one, the page loads again by itself.
 * Finishes if this is already the latest version, and fails without a connection.
 */
export async function updateNow(): Promise<void> {
  if (!navigator.onLine) throw new Error('No connection.')
  if (isOutdated) return window.location.reload()
  isAskedFor = true
  try {
    await registration?.update()
    if (registration?.installing || registration?.waiting) {
      await new Promise((_, reject) => window.setTimeout(reject, longestDownload))
    }
  } finally {
    isAskedFor = false
  }
}

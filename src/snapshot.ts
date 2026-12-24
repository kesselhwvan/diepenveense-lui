/**
 * Remembers how the start page and the last page looked. The next time, the
 * small script in index.html shows that picture at once, while the app itself
 * is still starting. The app then takes its place.
 */

// index.html reads this too.
const storageKey = 'data:snapshots'
const startPage = '#/'
const largest = 200_000

export function keepSnapshots() {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') saveSnapshot()
  })
  window.addEventListener('pagehide', saveSnapshot)
}

export function saveSnapshot() {
  const root = document.getElementById('root')
  // A picture of a form would show empty fields, and nobody can type in it.
  if (!root || document.querySelector('.form, [role="alert"], [role="status"]')) return
  const copy = root.cloneNode(true) as HTMLElement
  copy.querySelectorAll('.profile-menu').forEach((menu) => menu.remove())
  copy.querySelectorAll('[data-pressed]').forEach((element) => element.removeAttribute('data-pressed'))
  if (copy.innerHTML.length > largest) return

  const page = window.location.hash || startPage
  try {
    const old = JSON.parse(localStorage.getItem(storageKey) ?? '{}')
    const snapshots = { [startPage]: old[startPage], [page]: copy.innerHTML }
    localStorage.setItem(storageKey, JSON.stringify(snapshots))
  } catch {
    // Storage can be full or blocked. The app then starts with only the yellow bar.
  }
}

/** For when someone logs out. */
export function clearSnapshots() {
  try {
    localStorage.removeItem(storageKey)
  } catch {
    // Nothing was stored.
  }
}

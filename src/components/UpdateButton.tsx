import { useEffect, useState } from 'react'
import { isLatestVersion, updateNow } from '../update'

const searching = 'Zoeken…'
const latest = 'latest'
const failed = 'Geen verbinding'

/** Shows the version and whether it is the latest. A tap loads a newer one, also while a form is open. */
export function UpdateButton() {
  const [status, setStatus] = useState(searching)

  useEffect(() => {
    let isClosed = false
    isLatestVersion()
      .then((isLatest) => (isLatest ? latest : 'Tik om bij te werken'))
      .catch(() => failed)
      .then((result) => {
        if (!isClosed) setStatus(result)
      })
    return () => {
      isClosed = true
    }
  }, [])

  async function update() {
    setStatus(searching)
    try {
      await updateNow()
      setStatus(latest)
    } catch {
      setStatus(failed)
    }
  }

  return (
    <button
      className="button secondary update-button"
      type="button"
      disabled={status === searching}
      onClick={update}
    >
      App v{__APP_VERSION__}
      <small role="status">{status}</small>
    </button>
  )
}

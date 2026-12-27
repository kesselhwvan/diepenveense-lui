import { useEffect, useState } from 'react'
import { isLatestVersion, updateNow } from '../update'

const searching = 'zoeken…'
const latest = 'latest'
const failed = 'geen verbinding'

/** Shows the version and whether it is the latest. A tap loads a newer one, also while a form is open. */
export function UpdateButton() {
  const [status, setStatus] = useState(searching)

  useEffect(() => {
    let isClosed = false
    isLatestVersion()
      .then((isLatest) => (isLatest ? latest : 'bijwerken'))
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
      v{__APP_VERSION__}
      <small role="status">{status}</small>
    </button>
  )
}

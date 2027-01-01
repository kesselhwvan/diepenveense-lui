import { useEffect, useState } from 'react'
import { isLatestVersion, updateNow } from '../../update'

const texts = {
  searching: 'Zoeken naar een update…',
  latest: 'Dit is de nieuwste versie',
  outdated: 'Er is een nieuwe versie',
  failed: 'Geen verbinding',
}

/** Shows the version and whether it is the latest. A tap looks again. */
export function VersionCard() {
  const [status, setStatus] = useState<keyof typeof texts>('searching')

  useEffect(() => {
    let isClosed = false
    isLatestVersion()
      .then((isLatest) => (isLatest ? 'latest' : 'outdated'))
      .catch(() => 'failed' as const)
      .then((result) => {
        if (!isClosed) setStatus(result)
      })
    return () => {
      isClosed = true
    }
  }, [])

  async function update() {
    setStatus('searching')
    try {
      await updateNow()
      setStatus('latest')
    } catch {
      setStatus('failed')
    }
  }

  return (
    <div className="card">
      <span>
        <strong>Versie {__APP_VERSION__}</strong>
        <small role="status">{texts[status]}</small>
      </span>
      <button
        className={`refresh ${status}`}
        type="button"
        aria-label="Zoek update"
        disabled={status === 'searching'}
        onClick={update}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M19.500 12a7.500 7.500 0 1 1-2.200-5.300L19.500 9M19.500 4.500V9H15" />
        </svg>
      </button>
    </div>
  )
}

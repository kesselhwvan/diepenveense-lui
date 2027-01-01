import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { useStore } from '../../components/useStore'
import { notices, seeNotices } from '../../data/notices'
import { describeNotice, formatAgo, noticePath } from './describe'
import type { Notice } from './types'

/** What happened that concerns you. Scrolls by itself, in the room that is left on the screen. */
export function Notices() {
  const { data, failed } = useStore(notices)
  return (
    <>
      <h2>Meldingen</h2>
      {failed && <p>De meldingen konden niet worden geladen.</p>}
      {!data && !failed && <p>Laden…</p>}
      {data?.length === 0 && <p>Je hebt geen meldingen.</p>}
      {data && data.length > 0 && <NoticeList notices={data} />}
    </>
  )
}

/** Opening it counts as reading, but what was new stays marked while the page is open. */
function NoticeList({ notices }: { notices: Notice[] }) {
  const [openedAt] = useState(() => new Date())
  const [newIds, setNewIds] = useState<number[]>([])
  const unseen = notices.filter((notice) => !notice.seen).map((notice) => notice.id)
  const lastUnseen = Math.max(0, ...unseen)

  useEffect(() => {
    if (lastUnseen === 0) return
    setNewIds((before) => [...before, ...unseen])
    // If this fails, they are still new the next time.
    seeNotices(lastUnseen).catch(() => {})
    // Only when a newer one comes in.
  }, [lastUnseen])

  return (
    <div className="notices-room">
      <div className="notices">
        {notices.map((notice) => {
          const { before, after } = describeNotice(notice)
          return (
            <Link
              key={notice.id}
              className={newIds.includes(notice.id) || !notice.seen ? 'new' : undefined}
              to={noticePath(notice)}
            >
              {before}
              <strong>{notice.groupName}</strong>
              {after}
              <small>{formatAgo(notice.at, openedAt)}</small>
            </Link>
          )
        })}
      </div>
    </div>
  )
}

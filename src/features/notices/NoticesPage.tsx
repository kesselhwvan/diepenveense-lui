import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { Page } from '../../components/Page'
import { useStore } from '../../components/useStore'
import { notices, seeNotices } from '../../data/notices'
import { describeNotice, formatAgo, noticePath } from './describe'
import type { Notice } from './types'

/** What happened that concerns you. */
export function NoticesPage() {
  const { data, failed } = useStore(notices)
  return (
    <Page title="Meldingen" hideTitle back="/" loading={!data && !failed}>
      {failed && <p>De meldingen konden niet worden geladen.</p>}
      {data && <NoticeList notices={data} />}
    </Page>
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

  if (notices.length === 0) return <p>Je hebt geen meldingen.</p>
  return (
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
  )
}

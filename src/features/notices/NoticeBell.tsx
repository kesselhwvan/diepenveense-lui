import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { BarMenu } from '../../components/BarMenu'
import { useStore } from '../../components/useStore'
import { notices, seeNotices } from '../../data/notices'
import { describeNotice, formatAgo, noticePath } from './describe'
import type { Notice } from './types'

/** The bell in the yellow bar, with how many notices are new. */
export function NoticeBell() {
  const { data = [], failed } = useStore(notices)
  const count = data.filter((notice) => !notice.seen).length

  return (
    <BarMenu
      label={count > 0 ? `Meldingen, ${count} nieuw` : 'Meldingen'}
      count={count}
      icon={
        <path d="M6 10a6 6 0 0 1 12 0c0 4.5 1.75 6.250 2.500 7h-17C4.250 16.250 6 14.500 6 10ZM10 20.500a2.200 2.200 0 0 0 4 0" />
      }
    >
      <NoticeList notices={data} failed={failed} />
    </BarMenu>
  )
}

/** Opening it counts as reading, but what was new stays marked until it closes. */
function NoticeList({ notices, failed }: { notices: Notice[]; failed: boolean }) {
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
    <div className="notices">
      <h2>Meldingen</h2>
      {notices.length === 0 && (
        <p>{failed ? 'De meldingen konden niet worden geladen.' : 'Je hebt geen meldingen.'}</p>
      )}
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

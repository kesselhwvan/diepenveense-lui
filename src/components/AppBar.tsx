import { useContext } from 'react'
import { Link } from 'react-router'
import { isAsMember } from '../data/asMember'
import { notices } from '../data/notices'
import { access } from '../data/people'
import { BarLink } from './BarLink'
import { SectionName } from './sectionName'
import { useGoBack } from './useGoBack'
import { useStore } from './useStore'

/** The yellow bar that stays at the top: the way back, where you are and the icons. */
export function AppBar({ back }: { back?: string }) {
  const goBack = useGoBack(back ?? '/')
  const name = useContext(SectionName)
  const isAdmin = useStore(access).data?.you?.rights.admin
  const unseen = useStore(notices).data?.filter((notice) => !notice.seen).length ?? 0

  return (
    <header className="app-bar">
      <div>
        {back && (
          <Link
            className="bar-button back-link"
            to={back}
            aria-label="Terug"
            data-press-now
            onClick={(event) => {
              event.preventDefault()
              goBack()
            }}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M15 5l-7 7 7 7" />
            </svg>
          </Link>
        )}
        <span className="app-bar-name">
          {name}
          {isAsMember() && <small>Gewone gebruiker</small>}
        </span>
        {isAdmin && (
          <BarLink path="/access" label="Toegang">
            <path d="M4 6h16M4 12h16M4 18h16" />
          </BarLink>
        )}
        <BarLink
          path="/notices"
          label={unseen > 0 ? `Meldingen, ${unseen} nieuw` : 'Meldingen'}
          count={unseen}
        >
          <path d="M6 10a6 6 0 0 1 12 0c0 4.5 1.75 6.250 2.500 7h-17C4.250 16.250 6 14.500 6 10ZM10 20.500a2.200 2.200 0 0 0 4 0" />
        </BarLink>
        <BarLink path="/settings" label="Instellingen">
          <path d="M18.94 10.08L21.46 10.38L21.46 13.62L18.94 13.92L18.26 15.55L19.84 17.54L17.54 19.84L15.55 18.26L13.92 18.94L13.62 21.46L10.38 21.46L10.08 18.94L8.45 18.26L6.46 19.84L4.16 17.54L5.74 15.55L5.06 13.92L2.54 13.62L2.54 10.38L5.06 10.08L5.74 8.45L4.16 6.46L6.46 4.16L8.45 5.74L10.08 5.06L10.38 2.54L13.62 2.54L13.92 5.06L15.55 5.74L17.54 4.16L19.84 6.46L18.26 8.45Z" />
          <circle cx="12" cy="12" r="3" />
        </BarLink>
        <BarLink path="/profile" label="Profiel">
          <circle cx="12" cy="12" r="10" />
          <circle cx="12" cy="10" r="3.25" />
          <path d="M5.5 19.5a7 7 0 0 1 13 0" />
        </BarLink>
      </div>
    </header>
  )
}

import { useContext } from 'react'
import { Link, useLocation } from 'react-router'
import { isAsMember } from '../data/asMember'
import { access } from '../data/people'
import { NoticeBell } from '../features/notices/NoticeBell'
import { ProfileMenu } from './ProfileMenu'
import { SectionName } from './sectionName'
import { useGoBack } from './useGoBack'
import { useStore } from './useStore'

/** The yellow bar that stays at the top: the way back, where you are and the menus. */
export function AppBar({ back }: { back?: string }) {
  const goBack = useGoBack(back ?? '/')
  const name = useContext(SectionName)
  const isAdmin = useStore(access).data?.you?.rights.admin
  const isAccessOpen = useLocation().pathname.startsWith('/access')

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
          // Like the profile icon: a second tap closes it, back to where you were.
          <Link
            className="bar-button"
            to="/access"
            aria-label="Toegang"
            aria-expanded={isAccessOpen}
            data-press-now
            onClick={(event) => {
              if (!isAccessOpen) return
              event.preventDefault()
              goBack()
            }}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          </Link>
        )}
        <NoticeBell />
        <ProfileMenu />
      </div>
    </header>
  )
}

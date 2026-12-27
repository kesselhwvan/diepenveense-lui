import { useContext } from 'react'
import { Link, useLocation } from 'react-router'
import { isAsMember } from '../data/asMember'
import { access } from '../data/people'
import { ProfileMenu } from './ProfileMenu'
import { SectionName } from './sectionName'
import { SettingsMenu } from './SettingsMenu'
import { useGoBack } from './useGoBack'
import { useStore } from './useStore'

/** The yellow bar that stays at the top: the way back, where you are and the menus. */
export function AppBar({ back }: { back?: string }) {
  const goBack = useGoBack(back ?? '/')
  const name = useContext(SectionName)
  const isAdmin = useStore(access).data?.you?.rights.admin
  const { pathname } = useLocation()
  const isAccessOpen = pathname === '/access'
  const isHome = pathname === '/'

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
        <Link
          className="bar-button"
          to="/"
          aria-label="Start"
          aria-current={isHome ? 'page' : undefined}
          data-press-now
          onClick={(event) => {
            if (isHome) event.preventDefault()
          }}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M3.5 11L12 3.5l8.5 7.5M6 9v11h4.5v-6h3v6H18V9" />
          </svg>
        </Link>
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
        <SettingsMenu />
        <ProfileMenu />
      </div>
    </header>
  )
}

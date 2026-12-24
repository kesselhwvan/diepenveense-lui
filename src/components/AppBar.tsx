import { useContext } from 'react'
import { Link } from 'react-router'
import { ProfileMenu } from './ProfileMenu'
import { SectionName } from './sectionName'
import { useGoBack } from './useGoBack'

/** The yellow bar that stays at the top: the way back, where you are and your profile. */
export function AppBar({ back }: { back?: string }) {
  const goBack = useGoBack(back ?? '/')
  const name = useContext(SectionName)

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
        <span className="app-bar-name">{name}</span>
        <ProfileMenu />
      </div>
    </header>
  )
}

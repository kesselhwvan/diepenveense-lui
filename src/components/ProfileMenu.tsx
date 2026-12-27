import { getStoredEmail, logOut } from '../data/auth'
import { access } from '../data/people'
import { BarMenu } from './BarMenu'
import { useStore } from './useStore'

/** The profile icon, with your name, your email address and the way to log out. */
export function ProfileMenu() {
  return (
    <BarMenu
      label="Profiel"
      icon={
        <>
          <circle cx="12" cy="12" r="10" />
          <circle cx="12" cy="10" r="3.25" />
          <path d="M5.5 19.5a7 7 0 0 1 13 0" />
        </>
      }
    >
      <Profile />
    </BarMenu>
  )
}

function Profile() {
  const { data, failed } = useStore(access)
  const you = data?.you
  const email = getStoredEmail()

  return (
    <>
      <p>
        <strong>{you?.name ?? (failed ? 'Je naam kon niet worden geladen.' : 'Laden…')}</strong>
        {email && <small>{email}</small>}
        {you?.rights.admin && <small>Admin</small>}
      </p>
      <button className="button secondary" type="button" onClick={logOut}>
        Uitloggen
      </button>
    </>
  )
}

import { useNavigate } from 'react-router'
import { isAsMember } from '../data/asMember'
import { getStoredEmail, logOut, switchAsMember } from '../data/auth'
import { access } from '../data/people'
import { forgetWaiting, hasWaiting } from '../data/saveExpense'
import { isOffline } from '../data/store'
import { BarMenu } from './BarMenu'
import { PushSwitch } from './PushSwitch'
import { Switch } from './Switch'
import { UpdateButton } from './UpdateButton'
import { useStore } from './useStore'

/** The profile icon, with your name, your email address, the version of the app and the way to log out. */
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
  const navigate = useNavigate()

  function change(asMember: boolean) {
    // Everything has to be loaded again.
    if (isOffline()) return window.alert('Hiervoor heb je verbinding nodig.')
    void navigate('/')
    switchAsMember(asMember)
  }

  function leave() {
    const question =
      'Er staan nog uitgaven alleen op je telefoon. Als je uitlogt, ben je die kwijt. Toch uitloggen?'
    if (hasWaiting() && !window.confirm(question)) return
    forgetWaiting()
    void logOut()
  }

  return (
    <>
      <p>
        <strong>{you?.name ?? (failed ? 'Je naam kon niet worden geladen.' : 'Laden…')}</strong>
        {email && <small>{email}</small>}
        {you?.rights.admin && <small>Admin</small>}
      </p>
      <PushSwitch />
      {/* Always there while it is on, so there is always a way back. */}
      {(data?.isReallyAdmin || isAsMember()) && (
        <label>
          Bekijk als gewone gebruiker
          <Switch isOn={isAsMember()} onChange={change} />
        </label>
      )}
      <UpdateButton />
      <button className="button secondary" type="button" onClick={leave}>
        Uitloggen
      </button>
    </>
  )
}

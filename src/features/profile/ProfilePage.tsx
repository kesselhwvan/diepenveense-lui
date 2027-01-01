import { useNavigate } from 'react-router'
import { Page } from '../../components/Page'
import { Switch } from '../../components/Switch'
import { useStore } from '../../components/useStore'
import { isAsMember } from '../../data/asMember'
import { getStoredEmail, logOut, switchAsMember } from '../../data/auth'
import { access } from '../../data/people'
import { forgetWaiting, hasWaiting } from '../../data/saveExpense'
import { isOffline } from '../../data/store'
import { Notices } from '../notices/Notices'

/** Your name and email address, the way to log out, and below that your notices. */
export function ProfilePage() {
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
    <div className="profile-page">
      <Page title="Profiel" hideTitle back="/">
        <div className="profile">
          <div>
            <strong>{you?.name ?? (failed ? 'Je naam kon niet worden geladen.' : 'Laden…')}</strong>
            {email && <small>{email}</small>}
            {you?.rights.admin && <small>Admin</small>}
          </div>
          <button className="button secondary" type="button" onClick={leave}>
            Uitloggen
          </button>
        </div>
        {/* Always there while it is on, so there is always a way back. */}
        {(data?.isReallyAdmin || isAsMember()) && (
          <label className="card">
            <span>
              Bekijk als gewone gebruiker
              <small>Alleen voor admins</small>
            </span>
            <Switch isOn={isAsMember()} onChange={change} />
          </label>
        )}
        <Notices />
      </Page>
    </div>
  )
}

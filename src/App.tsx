import { useEffect, useLayoutEffect, useRef, useSyncExternalStore } from 'react'
import { Navigate, Route, Routes, useNavigate } from 'react-router'
import { useStore } from './components/useStore'
import { SectionName } from './components/sectionName'
import { ServicesPage } from './components/ServicesPage'
import { isAsMember, subscribeAsMember } from './data/asMember'
import { startLive } from './data/live'
import { access, canUse } from './data/people'
import { startSending } from './data/saveExpense'
import { AccessPage } from './features/access/AccessPage'
import { NoticesPage } from './features/notices/NoticesPage'
import { ProfilePage } from './features/profile/ProfilePage'
import { SettingsPage } from './features/settings/SettingsPage'
import { LoginPage } from './login/LoginPage'
import { useLogin } from './login/useLogin'
import { services } from './services'

// Behind the icons in the bar at the top.
const barPages = [
  { path: '/access', name: 'Toegang', element: <AccessPage /> },
  { path: '/notices', name: 'Meldingen', element: <NoticesPage /> },
  { path: '/settings/:tab?', name: 'Instellingen', element: <SettingsPage /> },
  { path: '/profile', name: 'Profiel', element: <ProfilePage /> },
]

export function App() {
  const loggedIn = useLogin()
  const asMember = useSyncExternalStore(subscribeAsMember, isAsMember)
  const navigate = useNavigate()
  const hasLoggedOut = useRef(false)
  const wasLoggedIn = useRef(loggedIn)

  // Logging in again starts on the start page. Someone who opens a link and then
  // logs in for the first time does get that page.
  useLayoutEffect(() => {
    if (wasLoggedIn.current && !loggedIn) hasLoggedOut.current = true
    wasLoggedIn.current = loggedIn
    if (hasLoggedOut.current) void navigate('/', { replace: true })
    if (loggedIn) hasLoggedOut.current = false
    // Only when someone logs in or out, not on every page.
  }, [loggedIn])

  useEffect(() => (loggedIn ? startLive() : undefined), [loggedIn])
  useEffect(() => (loggedIn ? startSending() : undefined), [loggedIn])

  if (!loggedIn) return <LoginPage />
  // Starts over when an admin switches, so everything is loaded again.
  return <Pages key={String(asMember)} />
}

function Pages() {
  const { data } = useStore(access)
  const allowed = services.filter((service) => canUse(data, service.path))

  return (
    <Routes>
      <Route path="/" element={<ServicesPage />} />
      {barPages.map(({ path, name, element }) => (
        <Route key={path} path={path} element={<SectionName value={name}>{element}</SectionName>} />
      ))}
      {allowed.map(({ path, name, component: Feature }) => (
        <Route
          key={path}
          path={`/${path}/*`}
          element={
            <SectionName value={name}>
              <Feature />
            </SectionName>
          }
        />
      ))}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

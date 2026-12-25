import { Navigate, Route, Routes } from 'react-router'
import { useStore } from './components/useStore'
import { SectionName } from './components/sectionName'
import { ServicesPage } from './components/ServicesPage'
import { access } from './data/people'
import { AccessPage } from './features/access/AccessPage'
import { LoginPage } from './login/LoginPage'
import { useLogin } from './login/useLogin'
import { services } from './services'

export function App() {
  const loggedIn = useLogin()
  if (!loggedIn) return <LoginPage />
  return <Pages />
}

function Pages() {
  const rights = useStore(access).data?.you?.rights
  const allowed = services.filter((service) => rights?.[service.path] !== false)

  return (
    <Routes>
      <Route path="/" element={<ServicesPage />} />
      <Route
        path="/access"
        element={
          <SectionName value="Toegang">
            <AccessPage />
          </SectionName>
        }
      />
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

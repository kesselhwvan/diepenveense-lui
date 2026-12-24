import { Navigate, Route, Routes } from 'react-router'
import { SectionName } from './components/sectionName'
import { ServicesPage } from './components/ServicesPage'
import { LoginPage } from './login/LoginPage'
import { useLogin } from './login/useLogin'
import { services } from './services'

export function App() {
  const login = useLogin()
  if (login === 'checking') return null
  if (login === 'loggedOut') return <LoginPage />

  return (
    <Routes>
      <Route path="/" element={<ServicesPage />} />
      {services.map(({ path, name, component: Feature }) => (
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

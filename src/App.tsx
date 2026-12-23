import { Navigate, Route, Routes } from 'react-router'
import { ServicesPage } from './components/ServicesPage'
import { services } from './services'

export function App() {
  return (
    <Routes>
      <Route path="/" element={<ServicesPage />} />
      {services.map(({ path, component: Feature }) => (
        <Route key={path} path={`/${path}/*`} element={<Feature />} />
      ))}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

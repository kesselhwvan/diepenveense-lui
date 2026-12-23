import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter } from 'react-router'
import { registerSW } from 'virtual:pwa-register'
import { App } from './App'
import './styles/theme.css'
import './styles/app.css'

// Loads a new version as soon as it is published. This reloads the page, so
// forms must save what the user is typing (see useExpenseDraft).
registerSW({ immediate: true })

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <HashRouter>
      <App />
    </HashRouter>
  </StrictMode>,
)

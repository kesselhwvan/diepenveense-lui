import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter } from 'react-router'
import { App } from './App'
import { refreshOnReturn } from './data/store'
import { startPressFeedback } from './press'
import { startUpdates } from './update'
import './styles/theme.css'
import './styles/app.css'

startPressFeedback()
refreshOnReturn()
void startUpdates()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <HashRouter>
      <App />
    </HashRouter>
  </StrictMode>,
)

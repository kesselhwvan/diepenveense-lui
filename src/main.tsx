import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter } from 'react-router'
import { App } from './App'
import { openTappedPages } from './data/push'
import { refreshOnReturn } from './data/store'
import { startPressFeedback } from './press'
import { keepSnapshots } from './snapshot'
import { startUpdates } from './update'
import './styles/theme.css'
import './styles/app.css'

startPressFeedback()
refreshOnReturn()
keepSnapshots()
openTappedPages()
void startUpdates()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <HashRouter>
      <App />
    </HashRouter>
  </StrictMode>,
)

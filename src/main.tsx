import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { registerSW } from 'virtual:pwa-register'
import { listenForInstallPrompt } from './presentation/stores/installPromptStore'
import { registerAppUpdates } from './presentation/utils/registerAppUpdates'

listenForInstallPrompt()
registerAppUpdates(registerSW)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

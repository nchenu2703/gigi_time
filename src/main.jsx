import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App.jsx'
import './styles.css'
import { registerSW } from 'virtual:pwa-register'

// Mises à jour : dès qu'une nouvelle version est en ligne, elle s'installe et la page se recharge.
// Vérification à l'ouverture, au retour sur l'appli et toutes les heures.
const updateSW = registerSW({
  immediate: true,
  onRegisteredSW(_url, reg) {
    if (!reg) return
    const check = () => reg.update().catch(() => {})
    setInterval(check, 60 * 60 * 1000)
    document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && check())
  }
})
void updateSW

// Demande au navigateur de ne pas effacer les données (stockage persistant)
navigator.storage?.persist?.()

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>
)

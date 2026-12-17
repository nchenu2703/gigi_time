import { useState } from 'react'
import { Sheet } from './Sheet.jsx'

const APP_URL = 'https://nchenu2703.github.io/gigi_time/'

const GUIDES = {
  iphone: {
    title: "Installer sur iPhone",
    steps: [
      ['Ouvrir dans Safari', "Ouvre l'adresse de l'appli dans Safari. Chrome ou les autres navigateurs ne proposent pas toujours l'installation sur iPhone."],
      ['Bouton Partager', "Appuie sur le bouton Partager : le carré avec une flèche vers le haut, en bas de l'écran (ou en haut à droite sur iPad)."],
      ["Sur l'écran d'accueil", "Fais défiler le menu et choisis « Sur l'écran d'accueil ». Si tu ne le vois pas, touche « Modifier les actions » pour l'ajouter."],
      ['Valider', "Garde le nom « Gigi time » et appuie sur « Ajouter » en haut à droite."],
      ["Ouvrir depuis l'icône", "L'appli apparaît sur ton écran d'accueil. Ouvre-la toujours depuis cette icône : elle s'affiche en plein écran et tes données y sont gardées."]
    ]
  },
  android: {
    title: 'Installer sur Android',
    steps: [
      ['Ouvrir dans Chrome', "Ouvre l'adresse de l'appli dans Chrome."],
      ['Menu ⋮', "Appuie sur les trois points en haut à droite. Chrome peut aussi proposer l'installation tout seul, avec un bandeau en bas de l'écran."],
      ["Installer l'application", "Choisis « Installer l'application » (ou « Ajouter à l'écran d'accueil »), puis confirme avec « Installer »."],
      ["Ouvrir depuis l'icône", "Gigi time apparaît avec tes autres applis. Ouvre-la depuis cette icône : elle s'affiche en plein écran et tes données y sont gardées."],
      ['Samsung Internet', "Avec le navigateur Samsung : menu ☰, puis « Ajouter la page à », puis « Écran d'accueil »."]
    ]
  }
}

// Tutoriels d'installation sur l'écran d'accueil (Réglages)
export function InstallGuide() {
  const [open, setOpen] = useState(null)
  const [copied, setCopied] = useState(false)
  const installed = window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone
  const guide = open && GUIDES[open]

  async function share(url = APP_URL, title = 'Gigi time') {
    if (navigator.share) {
      try {
        await navigator.share({ title, url })
        return
      } catch (err) {
        if (err.name === 'AbortError') return
      }
    }
    await navigator.clipboard?.writeText(url)
    setCopied(url)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <>
      {installed && <p className="muted small">L'appli est déjà installée sur cet appareil.</p>}
      <div className="tuto-buttons">
        <button className="btn" onClick={() => setOpen('iphone')}>
          Tuto iPhone
        </button>
        <button className="btn" onClick={() => setOpen('android')}>
          Tuto Android
        </button>
      </div>
      <button className="btn btn-ghost" onClick={() => share()}>
        {copied === APP_URL ? 'Adresse copiée' : "Partager l'adresse de l'appli"}
      </button>
      {/* Lien cadeau : installée depuis ce lien, l'appli s'appelle « Secret Santa » avec une icône de cadeau */}
      <button className="btn btn-ghost" onClick={() => share(`${APP_URL}cadeau/`, 'Secret Santa')}>
        {copied === `${APP_URL}cadeau/` ? 'Lien cadeau copié' : '🎁 Partager le lien cadeau (Secret Santa)'}
      </button>

      <Sheet open={!!guide} onClose={() => setOpen(null)} title={guide?.title}>
        <ol className="tuto">
          {guide?.steps.map(([title, text]) => (
            <li key={title}>
              <span className="strong">{title}</span>
              <span className="muted small">{text}</span>
            </li>
          ))}
        </ol>
        <p className="muted small">Adresse : {APP_URL}</p>
        <div className="sheet-actions">
          <button className="btn btn-primary" onClick={() => setOpen(null)}>
            Compris
          </button>
        </div>
      </Sheet>
    </>
  )
}

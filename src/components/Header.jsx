import { IconSettings, IconBack } from './Icons.jsx'
import { go } from '../lib/hooks.js'

// En-tête de page : titre à gauche, réglages (ou action) à droite
export function Header({ title, back, right }) {
  return (
    <header className="header">
      {back ? (
        <button className="icon-btn" onClick={() => (window.history.length > 1 ? window.history.back() : go('accueil'))} aria-label="Retour">
          <IconBack />
        </button>
      ) : (
        <h1>{title}</h1>
      )}
      {back && title && <h2 className="header-title">{title}</h2>}
      <div className="header-right">
        {right ?? (
          <button className="icon-btn" onClick={() => go('reglages')} aria-label="Réglages">
            <IconSettings />
          </button>
        )}
      </div>
    </header>
  )
}

export function Empty({ title, children }) {
  return (
    <div className="empty">
      <p className="empty-title">{title}</p>
      {children && <div className="muted">{children}</div>}
    </div>
  )
}

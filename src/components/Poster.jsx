import { img } from '../lib/tmdb.js'

// Affiche d'un film ou d'une série ; sans image, une vignette colorée avec le titre.
export function Poster({ path, name, size = 'w342', className = '', children }) {
  const src = img(path, size)
  const hue = [...(name || '')].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 7)
  return (
    <div className={`poster ${className}`} style={src ? undefined : { '--hue': hue }}>
      {src ? <img src={src} alt={name} loading="lazy" /> : <span className="poster-fallback">{name}</span>}
      {children}
    </div>
  )
}

// Carte cliquable : affiche + titre + sous-titre.
// toggle (facultatif) : petit bouton sur l'affiche, ex. « Vu au ciné » {on, onToggle, label, icon}
// overlay (facultatif) : contenu affiché par-dessus l'affiche (ex. logos des plateformes)
export function PosterCard({ title, subtitle, path, onClick, badge, progress, toggle, overlay }) {
  return (
    <div className="poster-card-wrap">
      <button className="poster-card" onClick={onClick}>
        <Poster path={path} name={title}>
          {badge && <span className="poster-badge">{badge}</span>}
          {overlay}
          {progress != null && (
            <span className="poster-progress">
              <span style={{ width: `${progress}%` }} />
            </span>
          )}
        </Poster>
        <span className="poster-title">{title}</span>
        {subtitle && <span className="poster-sub">{subtitle}</span>}
      </button>
      {toggle && (
        <button className={`poster-toggle ${toggle.on ? 'on' : ''}`} onClick={toggle.onToggle} aria-pressed={toggle.on} aria-label={toggle.label} title={toggle.label}>
          {toggle.icon}
        </button>
      )}
    </div>
  )
}

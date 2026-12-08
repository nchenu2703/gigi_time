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

// Carte cliquable : affiche + titre + sous-titre
export function PosterCard({ title, subtitle, path, onClick, badge, progress }) {
  return (
    <button className="poster-card" onClick={onClick}>
      <Poster path={path} name={title}>
        {badge && <span className="poster-badge">{badge}</span>}
        {progress != null && (
          <span className="poster-progress">
            <span style={{ width: `${progress}%` }} />
          </span>
        )}
      </Poster>
      <span className="poster-title">{title}</span>
      {subtitle && <span className="poster-sub">{subtitle}</span>}
    </button>
  )
}

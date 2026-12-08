import { useRef, useState } from 'react'
import { IconCheck, IconPlus, IconMinus } from './Icons.jsx'
import { img } from '../lib/tmdb.js'
import { frDate } from '../lib/format.js'

const SWIPE_THRESHOLD = 80

// Ligne d'épisode : compteur, swipe vers la droite = vu (+1), anti-spoiler (GT-13, GT-14, GT-19)
export function EpisodeRow({ ep, count, aired, antiSpoiler, onAdd, onRemove }) {
  const [dx, setDx] = useState(0)
  const [revealed, setRevealed] = useState(false)
  const [flash, setFlash] = useState(false)
  const start = useRef(null)

  const hidden = antiSpoiler && count === 0 && !revealed

  function onTouchStart(e) {
    if (!aired) return
    const t = e.touches[0]
    start.current = { x: t.clientX, y: t.clientY, locked: null }
  }

  function onTouchMove(e) {
    const s = start.current
    if (!s) return
    const t = e.touches[0]
    const mx = t.clientX - s.x
    const my = t.clientY - s.y
    // On décide une fois si le geste est horizontal (swipe) ou vertical (défilement)
    if (s.locked === null && (Math.abs(mx) > 8 || Math.abs(my) > 8)) s.locked = Math.abs(mx) > Math.abs(my) ? 'x' : 'y'
    if (s.locked === 'x') setDx(Math.max(0, Math.min(mx, 140)))
  }

  function onTouchEnd() {
    if (start.current && dx >= SWIPE_THRESHOLD) {
      onAdd()
      setFlash(true)
      setTimeout(() => setFlash(false), 500)
      navigator.vibrate?.(15)
    }
    start.current = null
    setDx(0)
  }

  return (
    <div className={`episode ${count > 0 ? 'seen' : ''} ${aired ? '' : 'future'} ${flash ? 'flash' : ''}`}>
      <div className="episode-swipe-bg" style={{ opacity: Math.min(dx / SWIPE_THRESHOLD, 1) }}>
        <IconCheck size={20} /> Vu
      </div>
      <div
        className="episode-inner"
        style={{ transform: `translateX(${dx}px)`, transition: dx ? 'none' : 'transform .2s' }}
        onTouchStart={onTouchStart}
        onTouchMove={onTouchMove}
        onTouchEnd={onTouchEnd}
        onTouchCancel={onTouchEnd}
      >
        {ep.still_path && (
          <div className={`episode-still ${hidden ? 'blurred' : ''}`}>
            <img src={img(ep.still_path, 'w185')} alt="" loading="lazy" />
          </div>
        )}
        <div className="episode-main">
          <span className="episode-title">
            <span className="episode-num">{ep.episode_number}</span> {ep.name}
          </span>
          {!aired && ep.air_date && <span className="muted small">Sortie le {frDate(ep.air_date)}</span>}
          {aired && ep.overview && (
            <span className={`episode-overview ${hidden ? 'blurred' : ''}`} onClick={() => hidden && setRevealed(true)}>
              {ep.overview}
            </span>
          )}
        </div>
        {aired && (
          <div className="episode-counter">
            {count === 0 ? (
              <button className="check-btn" onClick={onAdd} aria-label="Marquer vu">
                <IconCheck size={18} />
              </button>
            ) : (
              <>
                <button className="mini-btn" onClick={onRemove} aria-label="Retirer un visionnage">
                  <IconMinus size={14} />
                </button>
                <span className="count">×{count}</span>
                <button className="mini-btn" onClick={onAdd} aria-label="Ajouter un visionnage">
                  <IconPlus size={14} />
                </button>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'

// Panneau qui monte du bas de l'écran (choix, listes, confirmations)
export function Sheet({ open, onClose, title, children }) {
  useEffect(() => {
    if (!open) return
    const onKey = (e) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    document.body.classList.add('no-scroll')
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.classList.remove('no-scroll')
    }
  }, [open, onClose])

  if (!open) return null
  return createPortal(
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-handle" />
        {title && <h3 className="sheet-title">{title}</h3>}
        {children}
      </div>
    </div>,
    document.body
  )
}

// Choix de la date d'un visionnage groupé : aujourd'hui ou date inconnue.
// withCinema : propose aussi « Vu au ciné » (films) ; onChoose(choix, {cinema})
export function DateChoiceSheet({ open, onClose, onChoose, label, withCinema = false }) {
  const [cinema, setCinema] = useState(false)
  useEffect(() => {
    if (open) setCinema(false)
  }, [open])
  return (
    <Sheet open={open} onClose={onClose} title={label}>
      {withCinema && (
        <label className="toggle-row sheet-toggle">
          <span>Vu au ciné</span>
          <input type="checkbox" className="switch" checked={cinema} onChange={(e) => setCinema(e.target.checked)} />
        </label>
      )}
      <p className="muted small">Quand l'as-tu vu ?</p>
      <div className="sheet-actions">
        <button className="btn btn-primary" onClick={() => onChoose('today', { cinema })}>
          Aujourd'hui
        </button>
        <button className="btn" onClick={() => onChoose(null, { cinema })}>
          Il y a un moment (date inconnue)
        </button>
        <button className="btn btn-ghost" onClick={onClose}>
          Annuler
        </button>
      </div>
    </Sheet>
  )
}

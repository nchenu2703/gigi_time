import { useEffect, useRef, useState } from 'react'
import { useLibrary, useSagas, useSetting, go } from '../lib/hooks.js'
import { setSetting } from '../lib/db.js'
import { computeStats } from '../lib/stats.js'
import { evaluateAchievements } from '../lib/achievements.js'

// GT-28 : annonce les succès qui viennent d'être débloqués
export function AchievementToast() {
  const library = useLibrary()
  const { data: sagas } = useSagas(library)
  const seen = useSetting('achievementsSeen', null)
  const [toast, setToast] = useState(null)
  // Succès déjà annoncés pendant cette session (l'écriture en base est asynchrone)
  const announced = useRef(new Set())

  useEffect(() => {
    if (!library || sagas === undefined || seen === undefined) return
    const known = new Set([...(seen || []), ...announced.current])
    const unlocked = evaluateAchievements({ stats: computeStats(library), library, sagas }).filter((a) => a.unlocked)
    const fresh = unlocked.filter((a) => !known.has(a.id))
    if (!fresh.length) return
    for (const a of fresh) announced.current.add(a.id)
    setSetting('achievementsSeen', [...known, ...fresh.map((a) => a.id)])
    setToast(fresh)
  }, [library, sagas, seen])

  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(null), 5000)
    return () => clearTimeout(t)
  }, [toast])

  if (!toast) return null
  const [first, ...rest] = toast
  return (
    <button
      className="toast"
      onClick={() => {
        setToast(null)
        go('succes')
      }}
    >
      <span className="toast-icon" aria-hidden="true">
        {first.icon}
      </span>
      <span className="row-main">
        <span className="muted small">Succès débloqué{rest.length ? `s (${toast.length})` : ''}</span>
        <span className="strong">
          {first.name}
          {rest.length ? ` et ${rest.length} autre${rest.length > 1 ? 's' : ''}` : ''}
        </span>
      </span>
    </button>
  )
}

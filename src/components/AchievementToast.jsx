import { useEffect, useRef, useState } from 'react'
import { useLibrary, useSagas, useSetting, go } from '../lib/hooks.js'
import { setSetting } from '../lib/db.js'
import { computeStats } from '../lib/stats.js'
import { evaluateAchievements, earnedKeys, TIERS } from '../lib/achievements.js'

// GT-28 : annonce les rangs qui viennent d'être obtenus (depuis toujours et année en cours)
export function AchievementToast() {
  const library = useLibrary()
  const { data: sagas } = useSagas(library)
  const seen = useSetting('achievementsSeen', null)
  const [toast, setToast] = useState(null)
  // Rangs déjà annoncés pendant cette session (l'écriture en base est asynchrone)
  const announced = useRef(new Set())

  useEffect(() => {
    if (!library || sagas === undefined || seen === undefined) return
    const year = new Date().getFullYear()
    const scopes = [
      { scope: 'tout', list: evaluateAchievements({ stats: computeStats(library), library, sagas, year: null }) },
      { scope: String(year), list: evaluateAchievements({ stats: computeStats(library, year), library, sagas, year }) }
    ]
    const earned = scopes.flatMap(({ scope, list }) => earnedKeys(list, scope))
    // Ancien format (avant les rangs) : on enregistre l'état actuel sans tout annoncer
    if (seen && seen.length && !seen.some((k) => k.includes(':'))) {
      setSetting('achievementsSeen', earned)
      return
    }
    const known = new Set([...(seen || []), ...announced.current])
    const fresh = earned.filter((k) => !known.has(k))
    if (!fresh.length) return
    for (const k of fresh) announced.current.add(k)
    setSetting('achievementsSeen', [...known, ...fresh])
    // Le plus haut rang obtenu, pour l'annonce
    const items = fresh.map((k) => {
      const [scope, id, level] = k.split(':')
      const a = scopes.find((s) => s.scope === scope).list.find((x) => x.id === id)
      return { ...a, scope, level: Number(level) }
    })
    items.sort((a, b) => b.level - a.level)
    setToast(items)
  }, [library, sagas, seen])

  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(null), 5000)
    return () => clearTimeout(t)
  }, [toast])

  if (!toast) return null
  const [first, ...rest] = toast
  const tier = TIERS[first.level - 1]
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
        <span className="muted small">
          {rest.length ? `${toast.length} rangs obtenus` : 'Rang obtenu'}
          {first.scope !== 'tout' && ` · succès ${first.scope}`}
        </span>
        <span className="strong">
          {first.name} <span style={{ color: tier.color }}>{tier.name}</span>
          {rest.length ? ` et ${rest.length} autre${rest.length > 1 ? 's' : ''}` : ''}
        </span>
      </span>
    </button>
  )
}

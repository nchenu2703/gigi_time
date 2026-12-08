import { useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from './db.js'
import { seriesProgress, movieStatus } from './progress.js'

// --- Navigation par l'adresse (#/bibliotheque, #/titre/tv/1399…) ---
// Le « # » évite les erreurs 404 sur GitHub Pages.

const readHash = () => window.location.hash.replace(/^#\/?/, '') || 'accueil'

export function useRoute() {
  const [route, setRoute] = useState(readHash)
  useEffect(() => {
    const onChange = () => {
      setRoute(readHash())
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', onChange)
    return () => window.removeEventListener('hashchange', onChange)
  }, [])
  return route.split('/')
}

export const go = (path) => {
  window.location.hash = `#/${path}`
}

// --- Bibliothèque enrichie : titres + visionnages + progression, mis à jour en direct ---

export function useLibrary() {
  return useLiveQuery(async () => {
    const [titles, views] = await Promise.all([db.titles.toArray(), db.views.toArray()])
    const byTitle = new Map()
    for (const v of views) {
      if (!byTitle.has(v.titleKey)) byTitle.set(v.titleKey, [])
      byTitle.get(v.titleKey).push(v)
    }
    return titles.map((t) => {
      const tv = byTitle.get(t.key) || []
      if (t.type === 'movie') return { ...t, views: tv, count: tv.length, status: movieStatus(tv) }
      const p = seriesProgress(t, tv)
      return { ...t, views: tv, count: p.fullWatches, progress: p, status: p.status }
    })
  }, [])
}

// Réglage en direct. Renvoie undefined tant que la base n'a pas répondu.
export function useSetting(key, fallback = null) {
  const row = useLiveQuery(async () => ({ value: (await db.settings.get(key))?.value }), [key])
  if (row === undefined) return undefined
  return row.value ?? fallback
}

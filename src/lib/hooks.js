import { useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, today } from './db.js'
import { seriesProgress, movieStatus } from './progress.js'
import { tmdb } from './tmdb.js'
import { sagaProgress } from './sagas.js'
import { buildEvents } from './upcoming.js'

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

// --- Données asynchrones (TMDB) ---

// Exécute une fonction asynchrone quand ses dépendances changent. Renvoie {data, error, loading}.
export function useAsync(fn, deps) {
  const [state, setState] = useState({ data: undefined, error: null, loading: true })
  useEffect(() => {
    let alive = true
    setState((s) => ({ ...s, loading: true }))
    Promise.resolve()
      .then(fn)
      .then((data) => alive && setState({ data, error: null, loading: false }))
      .catch((error) => alive && setState({ data: undefined, error, loading: false }))
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)
  return state
}

// Sagas commencées : progression calculée à partir des collections TMDB
export function useSagas(library) {
  const ids = [...new Set((library || []).filter((t) => t.type === 'movie' && t.collection && t.views.length).map((t) => t.collection.id))].sort()
  const seen = (library || []).filter((t) => t.type === 'movie' && t.views.length).map((t) => t.tmdbId)
  const key = ids.join(',') + '|' + seen.sort().join(',')
  return useAsync(async () => {
    if (!library) return undefined
    const seenIds = new Set(seen)
    const cols = await Promise.all(ids.map((id) => tmdb.collection(id).catch(() => null)))
    return cols.filter(Boolean).map((c) => sagaProgress(c, seenIds, today()))
  }, [key, !!library])
}

// Sorties à venir (épisodes, films de sagas, films « À voir »)
export function useEvents(library, sagas) {
  const key = (library || []).map((t) => `${t.key}:${t.nextAir?.date || ''}:${t.views.length}:${t.abandoned ? 1 : 0}`).join('|') + '|' + (sagas || []).map((s) => `${s.id}:${s.seen}`).join(',')
  return useAsync(async () => (library && sagas ? buildEvents(library, sagas, today()) : undefined), [key, !!library, !!sagas])
}

// Plateformes cochées par l'utilisateur (ids TMDB)
export function usePlatforms() {
  return useSetting('platforms', [])
}

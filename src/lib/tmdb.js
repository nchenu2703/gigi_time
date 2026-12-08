// Client de l'API TMDB (https://developer.themoviedb.org)
// Le jeton vient des Réglages (saisi dans l'appli) ou de la variable VITE_TMDB_TOKEN au build.
// Sans jeton, l'appli tourne en mode démo (src/lib/demo.js).
import { db, getSetting } from './db.js'
import { demoFetch } from './demo.js'

const API = 'https://api.themoviedb.org/3'
const IMG = 'https://image.tmdb.org/t/p'

// Durée de validité du cache selon le type de requête (ms)
const HOUR = 60 * 60 * 1000
const TTL = { details: 24 * HOUR, season: 24 * HOUR, list: 6 * HOUR, search: 1 * HOUR }

export async function getToken() {
  return (await getSetting('tmdbToken')) || import.meta.env.VITE_TMDB_TOKEN || ''
}

export async function isDemo() {
  return !(await getToken())
}

export function img(path, size = 'w342') {
  return path ? `${IMG}/${size}${path}` : null
}

async function request(path, params = {}, ttl = TTL.details) {
  const token = await getToken()
  if (!token) return demoFetch(path, params)

  const query = new URLSearchParams({ language: 'fr-FR', region: 'FR', ...params })
  // Une clé v3 (32 caractères) passe en paramètre, un jeton v4 (JWT) en en-tête
  const isJwt = token.startsWith('eyJ')
  if (!isJwt) query.set('api_key', token)
  const url = `${API}${path}?${query}`
  const cacheKey = isJwt ? url : url.replace(token, 'KEY')

  const cached = await db.cache.get(cacheKey)
  if (cached && Date.now() - cached.at < ttl) return cached.data

  try {
    const res = await fetch(url, { headers: isJwt ? { Authorization: `Bearer ${token}` } : {} })
    if (res.status === 401) throw new Error('Jeton TMDB refusé : vérifie-le dans les Réglages.')
    if (!res.ok) throw new Error(`TMDB a répondu ${res.status}`)
    const data = await res.json()
    await db.cache.put({ url: cacheKey, data, at: Date.now() })
    return data
  } catch (err) {
    // Hors ligne : on se contente de la dernière réponse connue
    if (cached) return cached.data
    throw err
  }
}

export const tmdb = {
  search: (query, page = 1) => request('/search/multi', { query, page, include_adult: 'false' }, TTL.search),
  searchType: (type, query, page = 1) => request(`/search/${type}`, { query, page, include_adult: 'false' }, TTL.search),
  searchCollection: (query) => request('/search/collection', { query }, TTL.search),
  collection: (id) => request(`/collection/${id}`),
  // « watch/providers » : où regarder en France (données JustWatch)
  movie: (id) => request(`/movie/${id}`, { append_to_response: 'credits,watch/providers' }),
  tv: (id) => request(`/tv/${id}`, { append_to_response: 'credits,watch/providers' }),
  season: (id, n) => request(`/tv/${id}/season/${n}`, {}, TTL.season),
  trending: (type = 'all') => request(`/trending/${type}/week`, {}, TTL.list),
  popularMovies: () => request('/movie/popular', {}, TTL.list),
  popularTv: () => request('/tv/popular', {}, TTL.list),
  nowPlaying: (page = 1) => request('/movie/now_playing', { page }, TTL.list),
  upcomingMovies: (page = 1) => request('/movie/upcoming', { page }, TTL.list),
  // Où regarder un titre (sans le reste de la fiche) : pour les affiches de Découvrir
  watchProviders: (type, id) => request(`/${type}/${id}/watch/providers`, {}, TTL.details),
  recommendations: (type, id) => request(`/${type}/${id}/recommendations`, {}, TTL.list),
  genres: (type) => request(`/genre/${type}/list`, {}, 7 * 24 * HOUR),
  // Plateformes de streaming disponibles en France
  providers: (type) => request(`/watch/providers/${type}`, { watch_region: 'FR' }, 7 * 24 * HOUR),
  // Recherche par critères : plateformes, genres, tri
  discover: (type, { providers = [], genres = [], sort = 'popularity.desc', page = 1, minVotes } = {}) => {
    const params = { sort_by: sort, page, watch_region: 'FR' }
    if (providers.length) {
      params.with_watch_providers = providers.join('|')
      params.with_watch_monetization_types = 'flatrate|free|ads'
    }
    if (genres.length) params.with_genres = genres.join('|')
    if (minVotes) params['vote_count.gte'] = minVotes
    return request(`/discover/${type}`, params, TTL.list)
  },
  // Force le prochain appel à repasser par le réseau (ex. : rafraîchir une série)
  async invalidate(prefix) {
    await db.cache.filter((c) => c.url.includes(prefix)).delete()
  }
}

const SEARCH_PAGES = 3 // 3 pages de 20 résultats

// Recherche complète : plusieurs pages, et tous les films des sagas trouvées
// (ex. « star wars » renvoie aussi chaque épisode de la saga, même mal classé par TMDB).
//   kind : 'movie' | 'tv' | 'all'
export async function searchTitles(query, kind = 'all') {
  const pages = Array.from({ length: SEARCH_PAGES }, (_, i) => i + 1)
  const responses = await Promise.all(
    pages.map((p) => (kind === 'all' ? tmdb.search(query, p) : tmdb.searchType(kind, query, p)).catch(() => null))
  )
  if (!responses[0]) throw new Error('Recherche impossible : vérifie ta connexion.')

  const seen = new Set()
  const out = []
  const push = (r, type) => {
    const t = type || r.media_type
    if (t !== 'movie' && t !== 'tv') return
    const k = `${t}-${r.id}`
    if (seen.has(k)) return
    seen.add(k)
    out.push({ ...r, media_type: t })
  }

  // Films des sagas correspondant à la recherche, triés par date de sortie
  if (kind !== 'tv') {
    try {
      const cols = (await tmdb.searchCollection(query))?.results?.slice(0, 3) || []
      const details = await Promise.all(cols.map((c) => tmdb.collection(c.id).catch(() => null)))
      for (const col of details) {
        const parts = [...(col?.parts || [])].sort((a, b) => (a.release_date || '9999').localeCompare(b.release_date || '9999'))
        for (const part of parts) push(part, 'movie')
      }
    } catch {
      /* pas de saga trouvée : on garde la recherche simple */
    }
  }

  for (const res of responses) for (const r of res?.results || []) push(r, kind === 'all' ? null : kind)
  return out
}

// Nom et année d'un résultat TMDB (film ou série)
export const resultName = (r) => r.title || r.name || ''
export const resultYear = (r) => (r.release_date || r.first_air_date || '').slice(0, 4)

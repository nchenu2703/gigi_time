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
  search: (query) => request('/search/multi', { query, include_adult: 'false' }, TTL.search),
  movie: (id) => request(`/movie/${id}`, { append_to_response: 'credits' }),
  tv: (id) => request(`/tv/${id}`, { append_to_response: 'credits' }),
  season: (id, n) => request(`/tv/${id}/season/${n}`, {}, TTL.season),
  trending: () => request('/trending/all/week', {}, TTL.list),
  popularMovies: () => request('/movie/popular', {}, TTL.list),
  popularTv: () => request('/tv/popular', {}, TTL.list),
  // Force le prochain appel à repasser par le réseau (ex. : rafraîchir une série)
  async invalidate(prefix) {
    await db.cache.filter((c) => c.url.includes(prefix)).delete()
  }
}

// Nom et année d'un résultat TMDB (film ou série)
export const resultName = (r) => r.title || r.name || ''
export const resultYear = (r) => (r.release_date || r.first_air_date || '').slice(0, 4)

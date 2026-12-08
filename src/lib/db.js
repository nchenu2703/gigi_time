// Base de données locale (IndexedDB via Dexie) : tout reste sur le téléphone.
import Dexie from 'dexie'

export const db = new Dexie('gigi_time')

db.version(1).stores({
  // Un titre suivi. key = "movie-603" ou "tv-1399"
  //   type: 'movie' | 'tv'
  //   name, poster, backdrop, year, genres: [{id, name}]
  //   runtime (film, minutes), episodeRuntime (série, minutes, valeur par défaut)
  //   seasons: [{n, count, name}] (saisons diffusées ou annoncées, hors épisodes spéciaux)
  //   lastAired: {s, e} dernier épisode diffusé ; nextAir: {s, e, date} prochain épisode
  //   collection: {id, name} (saga TMDB, films uniquement)
  //   abandoned: bool ; cinema: bool (film vu au ciné)
  //   addedAt, updatedAt, syncedAt (dates ISO)
  titles: 'key, type, addedAt, updatedAt',

  // Un visionnage = une ligne. Le compteur d'un film ou d'un épisode = nombre de lignes.
  //   titleKey, season, episode (0 pour un film), date (ISO 'AAAA-MM-JJ' ou null = date inconnue)
  //   runtime (minutes, mémorisé pour les stats)
  views: '++id, titleKey, [titleKey+season+episode], date',

  // Listes perso : {id, name, items: [titleKey], createdAt}
  lists: '++id, name',

  // Réglages clé / valeur : tmdbToken, antiSpoiler, onboardingDone…
  settings: 'key',

  // Cache des réponses TMDB : {url, data, at}
  cache: 'url, at'
})

export const titleKey = (type, id) => `${type}-${id}`

export async function getSetting(key, fallback = null) {
  const row = await db.settings.get(key)
  return row ? row.value : fallback
}

export async function setSetting(key, value) {
  await db.settings.put({ key, value })
}

// Date du jour au format AAAA-MM-JJ (heure locale)
export function today() {
  const d = new Date()
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

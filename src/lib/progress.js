// Règles de calcul (cahier des charges, section « Règles de calcul »).
// Fonctions pures, sans accès à la base : testées dans tests/progress.test.js

export const epKey = (s, e) => `${s}-${e}`

// Liste des épisodes déjà diffusés d'une série : [{s, e}]
// Basée sur le nombre d'épisodes par saison et sur le dernier épisode diffusé.
export function airedEpisodes(title) {
  const out = []
  const last = title.lastAired
  if (!last) return out
  for (const season of [...(title.seasons || [])].sort((a, b) => a.n - b.n)) {
    if (season.n < 1 || season.n > last.s) continue
    const max = season.n === last.s ? Math.min(last.e, season.count || last.e) : season.count
    for (let e = 1; e <= max; e++) out.push({ s: season.n, e })
  }
  return out
}

// Compteurs par épisode à partir des visionnages : Map "s-e" -> nombre
export function countByEpisode(views) {
  const map = new Map()
  for (const v of views) {
    const k = epKey(v.season, v.episode)
    map.set(k, (map.get(k) || 0) + 1)
  }
  return map
}

// Progression d'une série
//   aired : épisodes diffusés ; watched : épisodes diffusés vus au moins une fois
//   percent : 0 à 100 ; fullWatches : nombre de fois où la série a été vue en entier
//   next : prochain épisode à voir {s, e} ou null ; status : a_voir | en_cours | termine | abandonnee
export function seriesProgress(title, views) {
  const aired = airedEpisodes(title)
  const counts = countByEpisode(views)
  let watched = 0
  let fullWatches = aired.length ? Infinity : 0
  let next = null
  for (const ep of aired) {
    const c = counts.get(epKey(ep.s, ep.e)) || 0
    if (c > 0) watched++
    else if (!next) next = ep
    fullWatches = Math.min(fullWatches, c)
  }
  const percent = aired.length ? Math.round((watched / aired.length) * 100) : 0
  let status = 'a_voir'
  if (title.abandoned) status = 'abandonnee'
  else if (aired.length && watched === aired.length) status = 'termine'
  else if (views.length > 0) status = 'en_cours'
  return { aired: aired.length, watched, percent, fullWatches, next, status }
}

// Statut d'un film : vu ou à voir
export function movieStatus(views) {
  return views.length > 0 ? 'vu' : 'a_voir'
}

export const STATUS_LABELS = {
  a_voir: 'À voir',
  en_cours: 'En cours',
  termine: 'Terminé',
  abandonnee: 'Abandonnée',
  vu: 'Vu'
}

// "S3 E5"
export const epLabel = (ep) => (ep ? `S${ep.s} E${ep.e}` : '')

// Total de minutes vues (durée mémorisée sur chaque visionnage)
export function totalMinutes(views) {
  return views.reduce((sum, v) => sum + (v.runtime || 0), 0)
}

// "12 h 30" ou "45 min"
export function formatDuration(minutes) {
  const m = Math.round(minutes)
  if (m < 60) return `${m} min`
  const h = Math.floor(m / 60)
  const r = m % 60
  return r ? `${h} h ${String(r).padStart(2, '0')}` : `${h} h`
}

// Compteur « vu en entier » d'une série (season = null) ou d'une saison :
// le plus petit compteur parmi ses épisodes diffusés. Renvoie aussi les épisodes concernés.
export function completion(title, views, season = null) {
  const eps = airedEpisodes(title).filter((ep) => season === null || ep.s === season)
  const counts = countByEpisode(views)
  const withCount = eps.map((ep) => ({ ...ep, count: counts.get(epKey(ep.s, ep.e)) || 0 }))
  const level = withCount.length ? Math.min(...withCount.map((ep) => ep.count)) : 0
  return {
    level,
    episodes: withCount,
    // « + » : les épisodes à compléter pour atteindre le niveau suivant
    toAdd: withCount.filter((ep) => ep.count === level)
  }
}

// Actions sur la bibliothèque : ajout de titres, visionnages, statuts, listes.
import { db, titleKey, today } from './db.js'
import { tmdb } from './tmdb.js'
import { airedEpisodes, epKey, completion } from './progress.js'

const nowIso = () => new Date().toISOString()

// Convertit une réponse TMDB en fiche de bibliothèque
export function toTitle(type, d) {
  const base = {
    key: titleKey(type, d.id),
    type,
    tmdbId: d.id,
    poster: d.poster_path || null,
    backdrop: d.backdrop_path || null,
    genres: (d.genres || []).map((g) => ({ id: g.id, name: g.name })),
    overview: d.overview || '',
    // Distribution principale, pour la stat « acteurs les plus vus »
    cast: (d.credits?.cast || []).slice(0, 10).map((c) => ({ id: c.id, name: c.name, profile: c.profile_path || null }))
  }
  if (type === 'movie') {
    return {
      ...base,
      name: d.title,
      year: (d.release_date || '').slice(0, 4),
      releaseDate: d.release_date || null,
      runtime: d.runtime || 110,
      collection: d.belongs_to_collection ? { id: d.belongs_to_collection.id, name: d.belongs_to_collection.name } : null
    }
  }
  const last = d.last_episode_to_air
  const next = d.next_episode_to_air
  return {
    ...base,
    name: d.name,
    year: (d.first_air_date || '').slice(0, 4),
    episodeRuntime: (d.episode_run_time || [])[0] || last?.runtime || 45,
    seasons: (d.seasons || [])
      .filter((s) => s.season_number >= 1)
      .map((s) => ({ n: s.season_number, count: s.episode_count, name: s.name })),
    lastAired: last ? { s: last.season_number, e: last.episode_number } : null,
    nextAir: next ? { s: next.season_number, e: next.episode_number, date: next.air_date } : null,
    showStatus: d.status || ''
  }
}

// Récupère les infos TMDB et met à jour (ou crée) le titre dans la bibliothèque
export async function syncTitle(type, id) {
  const details = type === 'movie' ? await tmdb.movie(id) : await tmdb.tv(id)
  if (!details) throw new Error('Titre introuvable')
  const fresh = toTitle(type, details)
  const existing = await db.titles.get(fresh.key)
  const title = {
    abandoned: false,
    cinema: false,
    addedAt: nowIso(),
    ...existing,
    ...fresh,
    updatedAt: existing?.updatedAt || nowIso(),
    syncedAt: nowIso()
  }
  await db.titles.put(title)
  return { title, details }
}

export const addTitle = (type, id) => syncTitle(type, id)

async function touch(key) {
  await db.titles.update(key, { updatedAt: nowIso() })
}

// Ajoute un visionnage (compteur +1)
export async function addView(key, season, episode, runtime, date = today()) {
  await db.views.add({ titleKey: key, season, episode, date, runtime })
  await touch(key)
}

// Retire le dernier visionnage d'un film ou d'un épisode (compteur −1)
export async function removeLastView(key, season, episode) {
  const rows = await db.views.where('[titleKey+season+episode]').equals([key, season, episode]).sortBy('id')
  const last = rows.at(-1)
  if (last) await db.views.delete(last.id)
}

// Durée de chaque épisode d'une saison, via TMDB (repli sur la durée par défaut)
async function seasonRuntimes(title, n) {
  const map = new Map()
  try {
    const s = await tmdb.season(title.tmdbId, n)
    for (const ep of s?.episodes || []) map.set(epKey(n, ep.episode_number), ep.runtime || title.episodeRuntime)
  } catch {
    /* hors ligne : durée par défaut */
  }
  return map
}

// « Saison vue » : +1 sur chaque épisode diffusé de la saison. Renvoie les id ajoutés (pour annuler).
export async function markSeason(key, n, date = today()) {
  const title = await db.titles.get(key)
  const runtimes = await seasonRuntimes(title, n)
  const rows = airedEpisodes(title)
    .filter((ep) => ep.s === n)
    .map((ep) => ({
      titleKey: key,
      season: ep.s,
      episode: ep.e,
      date,
      runtime: runtimes.get(epKey(ep.s, ep.e)) || title.episodeRuntime
    }))
  const ids = await db.views.bulkAdd(rows, { allKeys: true })
  await touch(key)
  return ids
}

// « Série entière vue » : +1 sur chaque épisode déjà diffusé
export async function markSeries(key, date = today()) {
  const title = await db.titles.get(key)
  const seasons = [...new Set(airedEpisodes(title).map((ep) => ep.s))]
  const ids = []
  for (const n of seasons) ids.push(...(await markSeason(key, n, date)))
  return ids
}

// Annule un ajout groupé (ids renvoyés par markSeason / markSeries)
export async function removeViews(ids) {
  await db.views.bulkDelete(ids)
}

// Retire des visionnages d'une série ou d'une saison (season = null : toute la série)
//   mode 'one' : −1 sur chaque épisode vu ; mode 'all' : remise à zéro
// Renvoie les lignes supprimées, pour pouvoir annuler avec restoreViews.
export async function unwatch(key, season = null, mode = 'one') {
  const rows = (await db.views.where('titleKey').equals(key).toArray()).filter((v) => season === null || v.season === season)
  let removed = rows
  if (mode === 'one') {
    const last = new Map()
    for (const v of rows) {
      const k = epKey(v.season, v.episode)
      if (!last.has(k) || v.id > last.get(k).id) last.set(k, v)
    }
    removed = [...last.values()]
  }
  await db.views.bulkDelete(removed.map((v) => v.id))
  return removed
}

export async function restoreViews(rows) {
  await db.views.bulkPut(rows)
}

// Ajout rapide depuis une recherche ou le démarrage rapide : « Vu » / « Vu en entier »
export async function quickWatched(type, id, date = null) {
  const { title } = await syncTitle(type, id)
  if (type === 'movie') await addView(title.key, 0, 0, title.runtime, date)
  // Série : un visionnage complet de plus, sans recompter les épisodes déjà vus
  else await watchOnceMore(title.key, null, date)
  return title
}

export async function setAbandoned(key, abandoned) {
  await db.titles.update(key, { abandoned })
}

export async function setCinema(key, cinema) {
  await db.titles.update(key, { cinema })
}

export async function setViewDate(id, date) {
  await db.views.update(id, { date: date || null })
}

// Supprime un titre, ses visionnages, et le retire des listes
export async function removeTitle(key) {
  await db.transaction('rw', db.titles, db.views, db.lists, async () => {
    await db.titles.delete(key)
    await db.views.where('titleKey').equals(key).delete()
    await db.lists.toCollection().modify((l) => {
      l.items = (l.items || []).filter((k) => k !== key)
    })
  })
}

// --- Listes perso ---

export const createList = (name) => db.lists.add({ name: name.trim(), items: [], createdAt: nowIso() })
export const renameList = (id, name) => db.lists.update(id, { name: name.trim() })
export const deleteList = (id) => db.lists.delete(id)

export async function toggleInList(listId, key) {
  const list = await db.lists.get(listId)
  const items = list.items || []
  await db.lists.update(listId, { items: items.includes(key) ? items.filter((k) => k !== key) : [...items, key] })
}

// --- Mise à jour en arrière-plan ---

const DAY = 24 * 60 * 60 * 1000
const ENDED = ['Ended', 'Canceled']
let refreshing = false

// Rafraîchit les séries suivies encore en production (nouvelles saisons, prochains épisodes)
// et les films « À voir » pas encore sortis. Quelques titres par lancement, les plus anciens d'abord.
export async function refreshStale(max = 30) {
  if (refreshing) return 0
  refreshing = true
  try {
    const now = Date.now()
    const todayIso = new Date().toISOString().slice(0, 10)
    const stale = (await db.titles.toArray())
      .filter((t) => {
        // Titres ajoutés avant la V3 : il leur manque la distribution
        if (!t.cast) return true
        if (now - new Date(t.syncedAt || 0).getTime() < DAY) return false
        return t.type === 'tv' ? !t.abandoned && !ENDED.includes(t.showStatus) : !t.releaseDate || t.releaseDate >= todayIso
      })
      .sort((a, b) => (a.syncedAt || '').localeCompare(b.syncedAt || ''))
      .slice(0, max)
    for (const t of stale) {
      try {
        await tmdb.invalidate(`/${t.type}/${t.tmdbId}?`)
        await syncTitle(t.type, t.tmdbId)
      } catch {
        /* hors ligne : on réessaiera au prochain lancement */
      }
    }
    return stale.length
  } finally {
    refreshing = false
  }
}

// --- Compteur « vu en entier » d'une série ou d'une saison (season = null : toute la série) ---

// « + » : un visionnage complet de plus. Seuls les épisodes manquants sont ajoutés
// (une série vue à moitié est complétée). Renvoie les id ajoutés, pour annuler.
export async function watchOnceMore(key, season = null, date = today()) {
  const title = await db.titles.get(key)
  const views = await db.views.where('titleKey').equals(key).toArray()
  const { toAdd } = completion(title, views, season)
  if (!toAdd.length) return []
  const runtimes = new Map()
  for (const n of new Set(toAdd.map((ep) => ep.s))) for (const [k, v] of await seasonRuntimes(title, n)) runtimes.set(k, v)
  const rows = toAdd.map((ep) => ({ titleKey: key, season: ep.s, episode: ep.e, date, runtime: runtimes.get(epKey(ep.s, ep.e)) || title.episodeRuntime }))
  const ids = await db.views.bulkAdd(rows, { allKeys: true })
  await touch(key)
  return ids
}

// « − » : un visionnage complet de moins (−1 sur chaque épisode diffusé). Sans effet si le compteur est à 0.
// Renvoie les lignes supprimées, pour annuler avec restoreViews.
export async function watchOnceLess(key, season = null) {
  const title = await db.titles.get(key)
  const views = await db.views.where('titleKey').equals(key).toArray()
  const { level, episodes } = completion(title, views, season)
  if (level === 0) return []
  const wanted = new Set(episodes.map((ep) => epKey(ep.s, ep.e)))
  const last = new Map()
  for (const v of views) {
    const k = epKey(v.season, v.episode)
    if (wanted.has(k) && (!last.has(k) || v.id > last.get(k).id)) last.set(k, v)
  }
  const removed = [...last.values()]
  await db.views.bulkDelete(removed.map((v) => v.id))
  return removed
}

// Passe des visionnages en « date inconnue » (ex. série ajoutée après coup)
export async function clearDates(ids) {
  await db.views.bulkUpdate(ids.map((id) => ({ key: id, changes: { date: null } })))
}

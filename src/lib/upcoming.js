// Sorties à venir de ce que l'utilisateur suit : épisodes de ses séries, films de ses sagas,
// films de sa liste « À voir » pas encore sortis. Sert à l'accueil et au calendrier (GT-23, GT-24).
import { tmdb } from './tmdb.js'
import { sagaName } from './sagas.js'

const addDays = (iso, n) => {
  const d = new Date(`${iso}T00:00:00`)
  d.setDate(d.getDate() + n)
  return d.toISOString().slice(0, 10)
}

export async function buildEvents(library, sagas, today, horizonDays = 365) {
  const until = addDays(today, horizonDays)
  const inRange = (date) => date && date >= today && date <= until
  const events = []
  const libKeys = new Set(library.map((t) => t.key))

  // Séries suivies : tous les épisodes connus de la prochaine saison
  const shows = library.filter((t) => t.type === 'tv' && !t.abandoned && t.nextAir?.date && (t.views.length > 0 || t.status === 'a_voir'))
  await Promise.all(
    shows.map(async (t) => {
      let episodes = []
      try {
        episodes = (await tmdb.season(t.tmdbId, t.nextAir.s))?.episodes || []
      } catch {
        /* hors ligne : seul le prochain épisode est connu */
      }
      if (!episodes.length) episodes = [{ season_number: t.nextAir.s, episode_number: t.nextAir.e, air_date: t.nextAir.date }]
      for (const ep of episodes) {
        if (!inRange(ep.air_date)) continue
        events.push({
          date: ep.air_date,
          kind: 'episode',
          key: t.key,
          type: 'tv',
          tmdbId: t.tmdbId,
          name: t.name,
          poster: t.poster,
          s: ep.season_number ?? t.nextAir.s,
          e: ep.episode_number,
          label: ep.episode_number === 1 ? `Saison ${ep.season_number ?? t.nextAir.s}` : `S${ep.season_number ?? t.nextAir.s} E${ep.episode_number}`,
          premiere: ep.episode_number === 1
        })
      }
    })
  )

  // Films de la liste « À voir » pas encore sortis
  for (const t of library) {
    if (t.type === 'movie' && t.views.length === 0 && inRange(t.releaseDate)) {
      events.push({ date: t.releaseDate, kind: 'movie', key: t.key, type: 'movie', tmdbId: t.tmdbId, name: t.name, poster: t.poster, label: 'Sortie au cinéma', premiere: true })
    }
  }

  // Prochains films des sagas commencées
  for (const saga of sagas || []) {
    if (saga.seen === 0) continue
    for (const p of saga.upcoming) {
      if (!inRange(p.release_date) || libKeys.has(`movie-${p.id}`)) continue
      events.push({ date: p.release_date, kind: 'saga', key: `movie-${p.id}`, type: 'movie', tmdbId: p.id, name: p.title, poster: p.poster_path, label: `Saga ${sagaName(saga.name)}`, premiere: true })
    }
  }

  return events.sort((a, b) => a.date.localeCompare(b.date) || a.name.localeCompare(b.name))
}

// Un seul évènement par titre (le plus proche) : pour la liste de l'accueil
export function nextPerTitle(events) {
  const seen = new Set()
  return events.filter((e) => (seen.has(e.key) ? false : seen.add(e.key)))
}

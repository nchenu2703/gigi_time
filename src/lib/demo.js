// Mode démo : utilisé tant qu'aucun jeton TMDB n'est configuré.
// Quelques titres réels avec des données simplifiées (sans affiches), pour tester l'appli.

const G = {
  action: { id: 28, name: 'Action' },
  aventure: { id: 12, name: 'Aventure' },
  fantastique: { id: 14, name: 'Fantastique' },
  sf: { id: 878, name: 'Science-Fiction' },
  drame: { id: 18, name: 'Drame' },
  crime: { id: 80, name: 'Crime' },
  sfFantasy: { id: 10765, name: 'Science-Fiction & Fantastique' },
  actionAventure: { id: 10759, name: 'Action & Adventure' }
}

const lotr = { id: 119, name: 'Le Seigneur des anneaux - Saga' }

const movies = {
  120: { title: 'Le Seigneur des anneaux : La Communauté de l\'anneau', release_date: '2001-12-18', runtime: 179, genres: [G.aventure, G.fantastique, G.action], belongs_to_collection: lotr },
  121: { title: 'Le Seigneur des anneaux : Les Deux Tours', release_date: '2002-12-18', runtime: 179, genres: [G.aventure, G.fantastique, G.action], belongs_to_collection: lotr },
  122: { title: 'Le Seigneur des anneaux : Le Retour du roi', release_date: '2003-12-17', runtime: 201, genres: [G.aventure, G.fantastique, G.action], belongs_to_collection: lotr },
  27205: { title: 'Inception', release_date: '2010-07-15', runtime: 148, genres: [G.action, G.sf, G.aventure] },
  157336: { title: 'Interstellar', release_date: '2014-11-05', runtime: 169, genres: [G.aventure, G.drame, G.sf] }
}

const shows = {
  1396: { name: 'Breaking Bad', first_air_date: '2008-01-20', genres: [G.drame, G.crime], episode_run_time: [47], seasons: [7, 13, 13, 13, 16], last: [5, 16], next: null },
  100088: { name: 'The Last of Us', first_air_date: '2023-01-15', genres: [G.drame, G.sfFantasy, G.actionAventure], episode_run_time: [55], seasons: [9, 7, 8], last: [2, 7], next: [3, 1, '2027-04-12'] },
  1399: { name: 'Game of Thrones', first_air_date: '2011-04-17', genres: [G.sfFantasy, G.drame, G.actionAventure], episode_run_time: [57], seasons: [10, 10, 10, 10, 10, 10, 7, 6], last: [8, 6], next: null }
}

// Plateformes de démonstration (logos absents)
const PROVIDERS = [
  { provider_id: 8, provider_name: 'Netflix', logo_path: null, display_priorities: { FR: 1 } },
  { provider_id: 119, provider_name: 'Amazon Prime Video', logo_path: null, display_priorities: { FR: 2 } },
  { provider_id: 381, provider_name: 'Canal+', logo_path: null, display_priorities: { FR: 3 } },
  { provider_id: 337, provider_name: 'Disney Plus', logo_path: null, display_priorities: { FR: 4 } }
]

function demoWhere(id) {
  const p = PROVIDERS[Number(id) % PROVIDERS.length]
  return { results: { FR: { link: 'https://www.themoviedb.org', flatrate: [p], rent: [PROVIDERS[1]] } } }
}

const overview = 'Résumé de démonstration. Ajoute ton jeton TMDB dans les réglages pour voir les vraies affiches et les vrais résumés.'

function movieDetails(id) {
  const m = movies[id]
  if (!m) return null
  return { id: Number(id), ...m, overview, poster_path: null, backdrop_path: null, credits: { cast: [] }, 'watch/providers': demoWhere(id) }
}

function tvDetails(id) {
  const t = shows[id]
  if (!t) return null
  return {
    id: Number(id),
    name: t.name,
    first_air_date: t.first_air_date,
    genres: t.genres,
    episode_run_time: t.episode_run_time,
    overview,
    poster_path: null,
    backdrop_path: null,
    status: t.next ? 'Returning Series' : 'Ended',
    seasons: t.seasons.map((count, i) => ({ season_number: i + 1, episode_count: count, name: `Saison ${i + 1}` })),
    last_episode_to_air: { season_number: t.last[0], episode_number: t.last[1] },
    next_episode_to_air: t.next ? { season_number: t.next[0], episode_number: t.next[1], air_date: t.next[2] } : null,
    credits: { cast: [] },
    'watch/providers': demoWhere(id)
  }
}

function season(id, n) {
  const t = shows[id]
  if (!t || !t.seasons[n - 1]) return null
  const count = t.seasons[n - 1]
  return {
    season_number: n,
    name: `Saison ${n}`,
    episodes: Array.from({ length: count }, (_, i) => ({
      episode_number: i + 1,
      season_number: n,
      name: `Épisode ${i + 1}`,
      overview,
      runtime: t.episode_run_time[0],
      still_path: null,
      air_date: n < t.last[0] || (n === t.last[0] && i + 1 <= t.last[1]) ? '2020-01-01' : '2027-01-01'
    }))
  }
}

const asResult = () => [
  ...Object.entries(movies).map(([id, m]) => ({ media_type: 'movie', id: Number(id), title: m.title, release_date: m.release_date, poster_path: null, genre_ids: m.genres.map((g) => g.id) })),
  ...Object.entries(shows).map(([id, t]) => ({ media_type: 'tv', id: Number(id), name: t.name, first_air_date: t.first_air_date, poster_path: null, genre_ids: t.genres.map((g) => g.id) }))
]

const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')

// Imite les réponses de l'API TMDB pour les chemins utilisés par l'appli
export function demoFetch(path, params = {}) {
  let m
  if (path.startsWith('/search/')) {
    if (Number(params.page || 1) > 1) return { results: [] }
    const q = norm(params.query || '')
    if (path === '/search/collection') {
      return { results: norm(lotr.name).includes(q) ? [{ id: lotr.id, name: lotr.name }] : [] }
    }
    const type = path.split('/')[2]
    return {
      results: asResult()
        .filter((r) => type === 'multi' || r.media_type === type)
        .filter((r) => norm(r.title || r.name).includes(q))
    }
  }
  if ((m = path.match(/^\/collection\/(\d+)$/))) {
    if (Number(m[1]) !== lotr.id) return null
    return { id: lotr.id, name: lotr.name, parts: asResult().filter((r) => movies[r.id]?.belongs_to_collection) }
  }
  if (path.startsWith('/trending/') || path.endsWith('/popular')) {
    const all = asResult()
    if (path.startsWith('/movie') || path.startsWith('/trending/movie')) return { results: all.filter((r) => r.media_type === 'movie') }
    if (path.startsWith('/tv') || path.startsWith('/trending/tv')) return { results: all.filter((r) => r.media_type === 'tv') }
    return { results: all }
  }
  if (path.startsWith('/watch/providers/')) return { results: PROVIDERS }
  if (path.startsWith('/genre/')) return { genres: Object.values(G) }
  if (path === '/movie/upcoming') return { results: [] }
  if (path === '/movie/now_playing') return { results: Number(params.page || 1) === 1 ? asResult().filter((r) => r.id === 157336) : [] }
  if ((m = path.match(/^\/discover\/(movie|tv)$/))) {
    if (Number(params.page || 1) > 1) return { results: [] }
    return { results: asResult().filter((r) => r.media_type === m[1]) }
  }
  if ((m = path.match(/^\/(movie|tv)\/(\d+)\/watch\/providers$/))) return demoWhere(m[2])
  if ((m = path.match(/^\/(movie|tv)\/(\d+)\/recommendations$/))) {
    return { results: asResult().filter((r) => r.media_type === m[1] && r.id !== Number(m[2])) }
  }
  if ((m = path.match(/^\/movie\/(\d+)$/))) return movieDetails(m[1])
  if ((m = path.match(/^\/tv\/(\d+)$/))) return tvDetails(m[1])
  if ((m = path.match(/^\/tv\/(\d+)\/season\/(\d+)$/))) return season(m[1], Number(m[2]))
  return null
}

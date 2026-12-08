// Succès à rangs (GT-28) : Bronze, Argent, Or, Platine.
// Deux tableaux : « Depuis toujours » et chaque année (objectifs plus courts).
// Fonctions pures, testées. ctx = { stats (computeStats sur la période), library, sagas, year (null = depuis toujours) }
import { seriesProgress } from './progress.js'

export const TIERS = [
  { id: 1, name: 'Bronze', color: '#cd7f32' },
  { id: 2, name: 'Argent', color: '#c0c7d0' },
  { id: 3, name: 'Or', color: '#ffc83d' },
  { id: 4, name: 'Platine', color: '#9fe7f5' }
]

const inYear = (date, year) => !year || (date || '').startsWith(String(year))
const lastDate = (views) => views.reduce((m, v) => (v.date && v.date > m ? v.date : m), '')
const periodViews = (t, year) => t.views.filter((v) => inYear(v.date, year))

// Sagas terminées ; pour une année : dont le dernier film vu l'a été cette année-là
function sagasDone({ sagas = [], library, year }) {
  const views = new Map(library.filter((t) => t.type === 'movie').map((t) => [t.tmdbId, t.views]))
  return (sagas || []).filter((s) => {
    if (s.status !== 'termine') return false
    if (!year) return true
    return inYear(lastDate((s.partIds || []).flatMap((id) => views.get(id) || [])), year)
  }).length
}

// Séries terminées ; pour une année : dont le dernier épisode a été vu cette année-là
const showsDone = ({ library, year }, minEpisodes = 0) =>
  library.filter((t) => t.type === 'tv' && t.status === 'termine' && t.progress.aired >= minEpisodes && (!year || inYear(lastDate(t.views), year))).length

// Plus grand nombre de visionnages complets d'un même titre sur la période
function maxRewatch({ library, year }) {
  let max = 0
  for (const t of library) {
    const pv = periodViews(t, year)
    if (!pv.length) continue
    max = Math.max(max, t.type === 'movie' ? pv.length : seriesProgress(t, pv).fullWatches)
  }
  return max
}

const classics = ({ library, year }) => library.filter((t) => t.type === 'movie' && Number(t.year) < 1980 && periodViews(t, year).length).length
const hours = (m) => Math.floor(m / 60)

// goals : [Bronze, Argent, Or, Platine] depuis toujours ; yearGoals : pour une année
export const FAMILIES = [
  { id: 'films', icon: '🍿', name: 'Cinéphile', unit: 'films vus', unit1: 'film vu', goals: [10, 50, 100, 250], yearGoals: [5, 25, 50, 100], value: (c) => c.stats.moviesSeen },
  { id: 'episodes', icon: '📺', name: 'Sérivore', unit: 'épisodes vus', unit1: 'épisode vu', goals: [100, 500, 1000, 2500], yearGoals: [50, 250, 500, 1000], value: (c) => c.stats.episodes },
  { id: 'heures', icon: '⏱️', name: "Temps d'écran", unit: 'heures', unit1: 'heure', goals: [100, 500, 1000, 2500], yearGoals: [50, 150, 300, 600], value: (c) => hours(c.stats.totalMinutes) },
  { id: 'saga', icon: '💍', name: 'Saga complète', unit: 'sagas vues en entier', unit1: 'saga vue en entier', goals: [5, 10, 15, 25], yearGoals: [2, 4, 6, 10], value: sagasDone },
  { id: 'completiste', icon: '✅', name: 'Complétiste', unit: 'séries terminées', unit1: 'série terminée', goals: [5, 10, 25, 50], yearGoals: [2, 5, 10, 20], value: (c) => showsDone(c) },
  { id: 'longue', icon: '🐢', name: 'Longue haleine', unit: 'séries de 100 épisodes ou plus terminées', unit1: 'série de 100 épisodes ou plus terminée', goals: [1, 3, 5, 10], yearGoals: [1, 2, 3, 5], value: (c) => showsDone(c, 100) },
  { id: 'marathon', icon: '🏃', name: 'Marathonien', unit: 'heures en une journée', unit1: 'heure en une journée', goals: [4, 6, 8, 12], yearGoals: [4, 6, 8, 12], value: (c) => hours(c.stats.bestDay?.minutes || 0) },
  { id: 'fidele', icon: '🔁', name: 'Fidèle', unit: 'fois le même titre', unit1: 'fois le même titre', goals: [2, 3, 5, 10], yearGoals: [2, 3, 4, 5], value: maxRewatch },
  { id: 'cine', icon: '🎟️', name: 'Habitué des salles', unit: 'films vus au ciné', unit1: 'film vu au ciné', goals: [5, 10, 25, 50], yearGoals: [2, 5, 10, 20], value: (c) => c.stats.cinemaMovies },
  { id: 'explorateur', icon: '🧭', name: 'Explorateur', unit: 'genres différents', unit1: 'genre', goals: [5, 10, 14, 18], yearGoals: [5, 8, 11, 14], value: (c) => c.stats.genres.length },
  { id: 'classique', icon: '📼', name: 'Classique', unit: 'films sortis avant 1980', unit1: 'film sorti avant 1980', goals: [1, 5, 10, 25], yearGoals: [1, 3, 5, 10], value: classics }
]

// État de chaque famille : rang atteint (0 = aucun, 1 = Bronze … 4 = Platine), prochain objectif, progression
export function evaluateAchievements(ctx) {
  return FAMILIES.map((f) => {
    const goals = ctx.year ? f.yearGoals : f.goals
    const current = f.value(ctx)
    const level = goals.filter((g) => current >= g).length
    const nextGoal = goals[level] ?? null
    const prevGoal = level ? goals[level - 1] : 0
    return {
      id: f.id,
      icon: f.icon,
      name: f.name,
      unit: f.unit,
      // « 1 film vu », « 10 films vus »
      label: (n) => `${n} ${n > 1 ? f.unit : f.unit1}`,
      goals,
      current,
      level,
      tier: level ? TIERS[level - 1] : null,
      nextGoal,
      progress: nextGoal === null ? 1 : Math.max(0, Math.min(1, (current - prevGoal) / (nextGoal - prevGoal)))
    }
  })
}

// Rangs obtenus, sous forme de clés uniques : "tout:saga:2", "2026:films:1"…
export function earnedKeys(list, scope) {
  return list.flatMap((a) => Array.from({ length: a.level }, (_, i) => `${scope}:${a.id}:${i + 1}`))
}

export const rankCount = (list) => list.reduce((s, a) => s + a.level, 0)
export const rankTotal = (list) => list.length * TIERS.length

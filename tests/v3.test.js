import { test } from 'node:test'
import assert from 'node:assert/strict'
import { computeStats, lastMonths, yearsWithViews, genreLabel } from '../src/lib/stats.js'
import { evaluateAchievements, earnedKeys } from '../src/lib/achievements.js'

const v = (date, runtime) => ({ date, runtime })
const actor = { id: 1, name: 'Mark Hamill', profile: null }

const library = [
  { key: 'movie-1', type: 'movie', year: '1977', count: 3, status: 'vu', cinema: true, genres: [{ id: 28, name: 'Action' }, { id: 12, name: 'Aventure' }], cast: [actor], views: [v('2026-03-01', 120), v('2026-03-02', 120), v(null, 120)] },
  { key: 'tv-2', type: 'tv', count: 1, status: 'termine', progress: { aired: 120 }, genres: [{ id: 10759, name: 'Action & Adventure' }, { id: 18, name: 'Drame' }], cast: [actor], views: [v('2026-03-01', 300), v('2025-12-31', 60)] }
]

test('stats depuis toujours : totaux, dates inconnues comprises', () => {
  const s = computeStats(library)
  assert.equal(s.totalMinutes, 720)
  assert.equal(s.movieMinutes, 360)
  assert.equal(s.episodes, 2)
  assert.equal(s.cinemaMovies, 1)
  assert.equal(s.undated, true)
})

test('genres films et séries regroupés, comptés une fois par titre', () => {
  const s = computeStats(library)
  assert.equal(genreLabel({ id: 12, name: 'Aventure' }), 'Action & Aventure')
  assert.deepEqual(s.genres[0], { name: 'Action & Aventure', minutes: 720 })
})

test("stats d'une année : seulement les visionnages datés de l'année", () => {
  const s = computeStats(library, 2026)
  assert.equal(s.totalMinutes, 540)
  assert.equal(s.bestDay.date, '2026-03-01')
  assert.equal(s.bestDay.minutes, 420)
  assert.equal(s.bestMonth.month, '2026-03')
})

test('plus revus et acteurs présents dans au moins 2 titres', () => {
  const s = computeStats(library)
  assert.equal(s.topRewatched[0].title.key, 'movie-1')
  assert.equal(s.topActors[0].name, 'Mark Hamill')
})

test('12 derniers mois et années disponibles', () => {
  const months = lastMonths(computeStats(library).byMonth, '2026-12-08')
  assert.equal(months.length, 12)
  assert.equal(months[0].month, '2026-01')
  assert.equal(months.find((m) => m.month === '2026-03').minutes, 540)
  assert.deepEqual(yearsWithViews(library), [2026, 2025])
})

test('succès à rangs : bronze, argent… et prochain objectif', () => {
  const sagas = Array.from({ length: 6 }, (_, i) => ({ status: 'termine', partIds: [1] }))
  const ctx = { stats: computeStats(library), library, sagas, year: null }
  const byId = Object.fromEntries(evaluateAchievements(ctx).map((a) => [a.id, a]))
  assert.equal(byId.saga.level, 1) // 6 sagas : Bronze (5), pas encore Argent (10)
  assert.equal(byId.saga.tier.name, 'Bronze')
  assert.equal(byId.saga.nextGoal, 10)
  assert.equal(byId.fidele.level, 2) // film vu 3 fois
  assert.equal(byId.classique.level, 1)
  assert.equal(byId.longue.level, 1)
  assert.equal(byId.marathon.level, 2) // 7 h en une journée
  assert.equal(byId.films.level, 0)
  assert.equal(byId.films.progress, 0.1)
})

test("succès de l'année : seulement ce qui a été vu cette année-là", () => {
  const sagas = [{ status: 'termine', partIds: [1] }, { status: 'termine', partIds: [1] }]
  const year = 2026
  const ctx = { stats: computeStats(library, year), library: library.map((t) => ({ ...t, tmdbId: 1 })), sagas, year }
  const byId = Object.fromEntries(evaluateAchievements(ctx).map((a) => [a.id, a]))
  assert.equal(byId.saga.level, 1) // 2 sagas finies en 2026 : Bronze annuel
  assert.equal(byId.fidele.current, 2) // 2 visionnages datés de 2026
  assert.equal(computeStats(library, 2025).totalMinutes, 60)
  const keys = earnedKeys(evaluateAchievements(ctx), '2026')
  assert.ok(keys.includes('2026:saga:1'))
})

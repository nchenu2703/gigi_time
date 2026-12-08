import { test } from 'node:test'
import assert from 'node:assert/strict'
import { sagaProgress, sagaName } from '../src/lib/sagas.js'
import { topGenres, favoriteSeeds } from '../src/lib/taste.js'
import { monthGrid, groupByDate } from '../src/lib/calendar.js'

const saga = {
  id: 10,
  name: 'Star Wars - La Saga',
  parts: [
    { id: 3, release_date: '1983-05-25' },
    { id: 1, release_date: '1977-05-25' },
    { id: 2, release_date: '1980-05-17' },
    { id: 9, release_date: '2028-12-18' },
    { id: 99, release_date: '' }
  ]
}

test('saga : progression, prochain film et films à venir', () => {
  const p = sagaProgress(saga, new Set([1]), '2026-12-08')
  assert.equal(p.released, 3)
  assert.equal(p.seen, 1)
  assert.equal(p.next.id, 2)
  assert.equal(p.status, 'en_cours')
  assert.deepEqual(p.upcoming.map((x) => x.id), [9])
})

test('saga terminée quand tous les films sortis sont vus', () => {
  const p = sagaProgress(saga, new Set([1, 2, 3]), '2026-12-08')
  assert.equal(p.status, 'termine')
  assert.equal(p.next, null)
})

test('nom court de saga', () => {
  assert.equal(sagaName('Star Wars - La Saga'), 'Star Wars')
  assert.equal(sagaName('Harry Potter - Saga'), 'Harry Potter')
  assert.equal(sagaName('Star Wars Saga'), 'Star Wars')
  assert.equal(sagaName('Le Seigneur des anneaux - Saga'), 'Le Seigneur des anneaux')
})

const lib = [
  { type: 'movie', count: 1, status: 'vu', updatedAt: '2026-12-01', genres: [{ id: 28, name: 'Action' }], views: [{ runtime: 120 }] },
  { type: 'movie', count: 3, status: 'vu', updatedAt: '2026-01-01', genres: [{ id: 18, name: 'Drame' }], views: [{ runtime: 100 }, { runtime: 100 }, { runtime: 100 }] },
  { type: 'tv', count: 0, status: 'abandonnee', updatedAt: '2026-12-05', genres: [{ id: 35, name: 'Comédie' }], views: [{ runtime: 30 }] }
]

test('genres préférés selon le temps passé', () => {
  assert.deepEqual(topGenres(lib, 'movie', 2), [18, 28])
})

test('coups de cœur : les plus revus d’abord, abandonnées exclues', () => {
  const seeds = favoriteSeeds(lib, 3)
  assert.equal(seeds.length, 2)
  assert.equal(seeds[0].count, 3)
})

test('grille du mois : décembre 2026 commence un mardi', () => {
  const weeks = monthGrid(2026, 11)
  assert.equal(weeks[0][0], null)
  assert.equal(weeks[0][1], '2026-12-01')
  assert.ok(weeks.every((w) => w.length === 7))
  assert.equal(weeks.flat().filter(Boolean).length, 31)
})

test('regroupement par jour', () => {
  const g = groupByDate([{ date: '2027-01-02' }, { date: '2027-01-01' }, { date: '2027-01-02' }])
  assert.deepEqual([...g.keys()], ['2027-01-01', '2027-01-02'])
  assert.equal(g.get('2027-01-02').length, 2)
})

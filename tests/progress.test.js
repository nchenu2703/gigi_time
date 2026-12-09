import { test } from 'node:test'
import assert from 'node:assert/strict'
import { airedEpisodes, seriesProgress, formatDuration, totalMinutes } from '../src/lib/progress.js'

const serie = {
  seasons: [{ n: 0, count: 3 }, { n: 1, count: 3 }, { n: 2, count: 4 }, { n: 3, count: 8 }],
  lastAired: { s: 2, e: 2 }
}
const vue = (season, episode) => ({ season, episode, runtime: 40 })

test('épisodes diffusés : hors spéciaux et jusqu’au dernier diffusé', () => {
  const eps = airedEpisodes(serie)
  assert.equal(eps.length, 5)
  assert.deepEqual(eps.at(-1), { s: 2, e: 2 })
})

test('série jamais vue', () => {
  const p = seriesProgress(serie, [])
  assert.equal(p.status, 'a_voir')
  assert.deepEqual(p.next, { s: 1, e: 1 })
  assert.equal(p.fullWatches, 0)
})

test('série en cours : progression et épisode suivant', () => {
  const p = seriesProgress(serie, [vue(1, 1), vue(1, 2)])
  assert.equal(p.status, 'en_cours')
  assert.equal(p.percent, 40)
  assert.deepEqual(p.next, { s: 1, e: 3 })
})

test('série vue 2 fois en entier = plus petit compteur', () => {
  const une = [vue(1, 1), vue(1, 2), vue(1, 3), vue(2, 1), vue(2, 2)]
  const p = seriesProgress(serie, [...une, ...une, vue(1, 1)])
  assert.equal(p.status, 'termine')
  assert.equal(p.fullWatches, 2)
  assert.equal(p.next, null)
})

test('une nouvelle saison repasse la série en cours', () => {
  const une = [vue(1, 1), vue(1, 2), vue(1, 3), vue(2, 1), vue(2, 2)]
  const p = seriesProgress({ ...serie, lastAired: { s: 2, e: 3 } }, une)
  assert.equal(p.status, 'en_cours')
  assert.deepEqual(p.next, { s: 2, e: 3 })
})

test('abandonnée prime sur le reste', () => {
  const p = seriesProgress({ ...serie, abandoned: true }, [vue(1, 1)])
  assert.equal(p.status, 'abandonnee')
})

test('durées', () => {
  assert.equal(formatDuration(45), '45 min')
  assert.equal(formatDuration(150), '2 h 30')
  assert.equal(formatDuration(totalMinutes([vue(1, 1), vue(1, 2), vue(1, 3)])), '2 h')
})

import { completion } from '../src/lib/progress.js'

test('compteur vu en entier : + complète seulement les épisodes manquants', () => {
  const partial = [vue(1, 1), vue(1, 2)]
  const c = completion(serie, partial)
  assert.equal(c.level, 0)
  assert.deepEqual(c.toAdd.map((ep) => `${ep.s}-${ep.e}`), ['1-3', '2-1', '2-2'])
  const saison1 = completion(serie, partial, 1)
  assert.deepEqual(saison1.toAdd.map((ep) => ep.e), [3])
  const full = completion(serie, [vue(1, 1), vue(1, 2), vue(1, 3), vue(1, 1)], 1)
  assert.equal(full.level, 1)
  assert.deepEqual(full.toAdd.map((ep) => ep.e), [2, 3])
})

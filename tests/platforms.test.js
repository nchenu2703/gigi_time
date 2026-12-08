import { test } from 'node:test'
import assert from 'node:assert/strict'
import { brandOf, expandPlatforms, streamingOf } from '../src/lib/platforms.js'

const providers = [
  { provider_id: 531, provider_name: 'Paramount Plus' },
  { provider_id: 582, provider_name: 'Paramount+ Amazon Channel' },
  { provider_id: 1899, provider_name: 'HBO Max' },
  { provider_id: 1825, provider_name: 'HBO Max Amazon Channel' },
  { provider_id: 8, provider_name: 'Netflix' },
  { provider_id: 119, provider_name: 'Amazon Prime Video' }
]

test('marque commune aux variantes', () => {
  assert.equal(brandOf('Paramount+ Amazon Channel'), 'paramount')
  assert.equal(brandOf('HBO Max'), 'hbo')
  assert.equal(brandOf('Canal+'), 'canal')
})

test('cocher Paramount+ inclut ses variantes, pas Prime Video', () => {
  assert.deepEqual(expandPlatforms([531], providers).sort((a, b) => a - b), [531, 582])
  assert.deepEqual(expandPlatforms([], providers), [])
})

test('les boutiques de location de la même marque ne sont pas incluses', () => {
  const list = [
    { provider_id: 119, provider_name: 'Amazon Prime Video' },
    { provider_id: 10, provider_name: 'Amazon Video' },
    { provider_id: 350, provider_name: 'Apple TV' },
    { provider_id: 2, provider_name: 'Apple TV Store' },
    { provider_id: 381, provider_name: 'Canal+' },
    { provider_id: 58, provider_name: 'Canal VOD' }
  ]
  assert.deepEqual(expandPlatforms([119, 350, 381], list).sort((a, b) => a - b), [119, 350, 381])
})

test('streaming seulement, une icône par marque, les miennes d’abord', () => {
  const fr = {
    flatrate: [
      { provider_id: 8, provider_name: 'Netflix', display_priority: 1 },
      { provider_id: 1825, provider_name: 'HBO Max Amazon Channel', display_priority: 40 },
      { provider_id: 1899, provider_name: 'HBO Max', display_priority: 20 }
    ],
    buy: [{ provider_id: 2, provider_name: 'Apple TV Store', display_priority: 3 }]
  }
  const list = streamingOf(fr, [1899])
  assert.deepEqual(list.map((p) => p.provider_id), [1899, 8])
  assert.equal(streamingOf({ buy: fr.buy }).length, 0)
})

import { watchStatus } from '../src/lib/platforms.js'

test('titre regardable ou non', () => {
  const today = '2026-12-08'
  assert.equal(watchStatus({ inCinema: true, today }), 'cinema')
  assert.equal(watchStatus({ releaseDate: '2027-01-10', today }), 'soon')
  assert.equal(watchStatus({ releaseDate: '2020-01-01', where: { flatrate: [{ provider_id: 8, provider_name: 'Netflix' }] }, today }), 'streaming')
  assert.equal(watchStatus({ releaseDate: '2020-01-01', where: { buy: [{ provider_id: 2, provider_name: 'Apple TV Store' }] }, today }), 'buy')
  assert.equal(watchStatus({ releaseDate: '2026-09-11', where: null, today }), 'none')
})

// Sagas (collections TMDB) : progression et films à venir. Fonctions pures, testées.

const byRelease = (a, b) => (a.release_date || '9999').localeCompare(b.release_date || '9999')

// collection : réponse TMDB /collection/{id} ; seenIds : Set des id TMDB de films vus ; today : 'AAAA-MM-JJ'
export function sagaProgress(collection, seenIds, today) {
  const parts = [...(collection.parts || [])].filter((p) => p.release_date).sort(byRelease)
  const released = parts.filter((p) => p.release_date <= today)
  const upcoming = parts.filter((p) => p.release_date > today)
  const seen = released.filter((p) => seenIds.has(p.id)).length
  const next = released.find((p) => !seenIds.has(p.id)) || null
  let status = 'en_cours'
  if (seen === 0) status = 'a_voir'
  else if (seen === released.length) status = 'termine'
  return {
    id: collection.id,
    name: collection.name,
    poster: collection.poster_path || released[0]?.poster_path || null,
    released: released.length,
    seen,
    next,
    upcoming,
    status,
    partIds: released.map((p) => p.id) // films déjà sortis de la saga
  }
}

// Nom court d'une saga : « Harry Potter - Saga » -> « Harry Potter »
export function sagaName(name = '') {
  return name.replace(/\s*[-–:]?\s*(la\s+)?(saga|collection)$/i, '').replace(/^(la\s+)?saga\s+/i, '').trim() || name
}

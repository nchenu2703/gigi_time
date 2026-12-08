// Goûts de l'utilisateur déduits de ce qu'il regarde (pas de note : on se fie aux visionnages).
// Fonctions pures, testées. « library » = résultat de useLibrary().

// Minutes vues par genre : Map id -> {name, minutes}. type : 'movie' | 'tv' | null (tous)
export function genreMinutes(library, type = null) {
  const map = new Map()
  for (const t of library) {
    if (type && t.type !== type) continue
    const minutes = t.views.reduce((s, v) => s + (v.runtime || 0), 0)
    if (!minutes) continue
    for (const g of t.genres || []) {
      const cur = map.get(g.id) || { id: g.id, name: g.name, minutes: 0 }
      cur.minutes += minutes
      map.set(g.id, cur)
    }
  }
  return map
}

// Les n genres les plus regardés (ids)
export function topGenres(library, type, n = 3) {
  return [...genreMinutes(library, type).values()]
    .sort((a, b) => b.minutes - a.minutes)
    .slice(0, n)
    .map((g) => g.id)
}

// Titres « coup de cœur » qui servent de base aux suggestions :
// d'abord les plus revus (revu 2 fois ou plus), puis les plus récents.
export function favoriteSeeds(library, n = 3) {
  return library
    .filter((t) => t.views.length > 0 && t.status !== 'abandonnee')
    .sort((a, b) => {
      const fa = a.count >= 2 ? 1 : 0
      const fb = b.count >= 2 ? 1 : 0
      if (fa !== fb) return fb - fa
      if (fa && a.count !== b.count) return b.count - a.count
      return (b.updatedAt || '').localeCompare(a.updatedAt || '')
    })
    .slice(0, n)
}

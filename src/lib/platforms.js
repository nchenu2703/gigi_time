// Plateformes de streaming : regroupement des variantes d'une même marque. Fonctions pures, testées.

// Plateformes principales en France, affichées en premier (ids TMDB)
export const MAIN_IDS = [8, 119, 337, 381, 1899, 531, 350, 283, 234, 147, 415, 11, 223, 188]

export const norm = (t = '') => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')

// « Marque » d'une plateforme : regroupe ses variantes
// (ex. « Paramount Plus », « Paramount+ Amazon Channel », « Paramount Plus Premium »)
export function brandOf(name = '') {
  return norm(name)
    .split(/[^a-z0-9]+/)
    .filter(Boolean)[0]
}

const RENTAL_STORE = /\b(store|vod)\b|^amazon video$/i

// Ids des plateformes cochées + leurs variantes de même marque
export function expandPlatforms(selected = [], providers = []) {
  if (!selected.length) return []
  const brands = new Set(providers.filter((p) => selected.includes(p.provider_id)).map((p) => brandOf(p.provider_name)))
  const ids = new Set(selected)
  for (const p of providers) {
    // Boutiques de location / achat de la même marque exclues (Apple TV Store, Amazon Video, Canal VOD…)
    if (RENTAL_STORE.test(p.provider_name)) continue
    if (brands.has(brandOf(p.provider_name))) ids.add(p.provider_id)
  }
  return [...ids]
}


// Plateformes de streaming d'un titre (abonnement, gratuit, avec pub), sans l'achat ni la location.
// Une seule par marque ; celles de l'utilisateur d'abord.
export function streamingOf(whereFr, myIds = []) {
  if (!whereFr) return []
  const all = [...(whereFr.flatrate || []), ...(whereFr.free || []), ...(whereFr.ads || [])]
  const byBrand = new Map()
  for (const p of all) {
    const b = brandOf(p.provider_name)
    const cur = byBrand.get(b)
    const mine = myIds.includes(p.provider_id)
    if (!cur || (mine && !cur.mine) || (mine === cur.mine && (p.display_priority ?? 999) < (cur.display_priority ?? 999))) byBrand.set(b, { ...p, mine })
  }
  return [...byBrand.values()].sort((a, b) => (b.mine ? 1 : 0) - (a.mine ? 1 : 0) || (a.display_priority ?? 999) - (b.display_priority ?? 999))
}

// Peut-on regarder ce titre ? (pour ne proposer que des titres accessibles)
//   'cinema'    : à l'affiche en France
//   'soon'      : pas encore sorti
//   'streaming' : sur une plateforme (abonnement, gratuit, avec pub)
//   'buy'       : seulement en location ou à l'achat
//   'none'      : sorti, mais introuvable en France → à ne pas proposer
export function watchStatus({ releaseDate, where, inCinema, today }) {
  if (inCinema) return 'cinema'
  if (releaseDate && releaseDate > today) return 'soon'
  if (streamingOf(where).length) return 'streaming'
  if (where && ((where.rent || []).length || (where.buy || []).length)) return 'buy'
  return 'none'
}

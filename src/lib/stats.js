// Statistiques de visionnage (GT-26, GT-27). Fonctions pures, testées.
// « library » = résultat de useLibrary() : titres avec leurs visionnages (views).

// Les genres TMDB diffèrent entre films et séries (« Action & Adventure » côté séries) :
// on les regroupe sous un même nom.
const GENRE_GROUPS = {
  28: 'Action & Aventure',
  12: 'Action & Aventure',
  10759: 'Action & Aventure',
  878: 'SF & Fantastique',
  14: 'SF & Fantastique',
  10765: 'SF & Fantastique',
  10752: 'Guerre & Politique',
  10768: 'Guerre & Politique',
  16: 'Animation',
  10762: 'Jeunesse',
  10751: 'Familial'
}
export const genreLabel = (g) => GENRE_GROUPS[g.id] || g.name

// Filtre de période : year = 2026, ou null pour « depuis toujours » (dates inconnues comprises)
const inPeriod = (v, year) => (year ? (v.date || '').startsWith(String(year)) : true)

export function computeStats(library, year = null) {
  const titles = library
    .map((t) => ({ ...t, periodViews: t.views.filter((v) => inPeriod(v, year)) }))
    .filter((t) => t.periodViews.length > 0)

  const minutesOf = (t) => t.periodViews.reduce((s, v) => s + (v.runtime || 0), 0)
  const movies = titles.filter((t) => t.type === 'movie')
  const shows = titles.filter((t) => t.type === 'tv')

  // Genres : minutes par genre regroupé, chaque titre compté une fois par groupe
  const genres = new Map()
  for (const t of titles) {
    const m = minutesOf(t)
    for (const label of new Set((t.genres || []).map(genreLabel))) genres.set(label, (genres.get(label) || 0) + m)
  }

  // Minutes par mois (AAAA-MM) et par jour, visionnages datés seulement
  const byMonth = new Map()
  const byDay = new Map()
  for (const t of titles) {
    for (const v of t.periodViews) {
      if (!v.date) continue
      byMonth.set(v.date.slice(0, 7), (byMonth.get(v.date.slice(0, 7)) || 0) + (v.runtime || 0))
      byDay.set(v.date, (byDay.get(v.date) || 0) + (v.runtime || 0))
    }
  }
  const bestDay = [...byDay].sort((a, b) => b[1] - a[1])[0] || null
  const bestMonth = [...byMonth].sort((a, b) => b[1] - a[1])[0] || null

  // Acteurs : minutes passées avec chacun (distribution principale mémorisée sur le titre)
  const actors = new Map()
  for (const t of titles) {
    const m = minutesOf(t)
    for (const c of t.cast || []) {
      const cur = actors.get(c.id) || { id: c.id, name: c.name, profile: c.profile, minutes: 0, titles: 0 }
      cur.minutes += m
      cur.titles += 1
      actors.set(c.id, cur)
    }
  }

  const rewatchCount = (t) => (t.type === 'movie' ? t.periodViews.length : t.count)

  return {
    year,
    totalMinutes: titles.reduce((s, t) => s + minutesOf(t), 0),
    movieMinutes: movies.reduce((s, t) => s + minutesOf(t), 0),
    showMinutes: shows.reduce((s, t) => s + minutesOf(t), 0),
    moviesSeen: movies.length,
    movieViews: movies.reduce((s, t) => s + t.periodViews.length, 0),
    showsWatched: shows.length,
    episodes: shows.reduce((s, t) => s + t.periodViews.length, 0),
    showsDone: shows.filter((t) => t.status === 'termine').length,
    cinemaMovies: movies.filter((t) => t.cinema).length,
    cinemaMinutes: movies.filter((t) => t.cinema).reduce((s, t) => s + minutesOf(t), 0),
    genres: [...genres].map(([name, minutes]) => ({ name, minutes })).sort((a, b) => b.minutes - a.minutes),
    byMonth,
    bestDay: bestDay && { date: bestDay[0], minutes: bestDay[1] },
    bestMonth: bestMonth && { month: bestMonth[0], minutes: bestMonth[1] },
    topRewatched: titles
      .map((t) => ({ title: t, count: rewatchCount(t) }))
      .filter((x) => x.count >= 2)
      .sort((a, b) => b.count - a.count || minutesOf(b.title) - minutesOf(a.title))
      .slice(0, 5),
    longestShows: shows
      .map((t) => ({ title: t, minutes: minutesOf(t) }))
      .sort((a, b) => b.minutes - a.minutes)
      .slice(0, 5),
    topActors: [...actors.values()].filter((a) => a.titles >= 2).sort((a, b) => b.minutes - a.minutes).slice(0, 5),
    undated: titles.some((t) => t.periodViews.some((v) => !v.date))
  }
}

// 12 derniers mois (y compris le mois en cours) : [{month: 'AAAA-MM', minutes}]
export function lastMonths(byMonth, todayIso, n = 12) {
  const [y, m] = todayIso.split('-').map(Number)
  const out = []
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(y, m - 1 - i, 1)
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
    out.push({ month: key, minutes: byMonth.get(key) || 0 })
  }
  return out
}

// Années pour lesquelles il existe des visionnages datés, la plus récente d'abord
export function yearsWithViews(library) {
  const years = new Set()
  for (const t of library) for (const v of t.views) if (v.date) years.add(Number(v.date.slice(0, 4)))
  return [...years].sort((a, b) => b - a)
}

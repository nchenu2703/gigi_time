// Calendrier : grille du mois et regroupement des sorties par jour. Fonctions pures, testées.

const pad = (n) => String(n).padStart(2, '0')
export const isoDate = (y, m, d) => `${y}-${pad(m + 1)}-${pad(d)}` // m : 0 = janvier

// Semaines du mois, lundi en premier : [[null, null, '2026-12-01', …], …]
export function monthGrid(year, month) {
  const first = new Date(year, month, 1)
  const days = new Date(year, month + 1, 0).getDate()
  const offset = (first.getDay() + 6) % 7 // lundi = 0
  const cells = [...Array(offset).fill(null), ...Array.from({ length: days }, (_, i) => isoDate(year, month, i + 1))]
  while (cells.length % 7) cells.push(null)
  const weeks = []
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7))
  return weeks
}

// Map date -> sorties de ce jour, dans l'ordre chronologique
export function groupByDate(events) {
  const map = new Map()
  for (const e of [...events].sort((a, b) => a.date.localeCompare(b.date))) {
    if (!map.has(e.date)) map.set(e.date, [])
    map.get(e.date).push(e)
  }
  return map
}

export const MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre']
export const WEEKDAYS = ['L', 'M', 'M', 'J', 'V', 'S', 'D']

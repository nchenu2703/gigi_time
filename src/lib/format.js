import { today } from './db.js'

// Nombre de jours entre aujourd'hui et une date AAAA-MM-JJ
export function daysUntil(date) {
  const d = new Date(`${date}T00:00:00`)
  const t = new Date(`${today()}T00:00:00`)
  return Math.round((d - t) / 86400000)
}

export function countdown(date) {
  const n = daysUntil(date)
  if (n === 0) return "Aujourd'hui"
  if (n === 1) return 'Demain'
  if (n < 0) return 'Sorti'
  return `Dans ${n} jours`
}

// "12 avril 2027"
export function frDate(date) {
  return new Date(`${date}T00:00:00`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })
}

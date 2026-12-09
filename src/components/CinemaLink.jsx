import { useSetting } from '../lib/hooks.js'
import { IconClapper } from './Icons.jsx'

export const DEFAULT_CINEMA = { name: 'Pathé Valence', url: 'https://www.pathe.fr/cinemas/cinema-pathe-valence' }

export function useMyCinema() {
  const c = useSetting('myCinema', DEFAULT_CINEMA)
  return c && c.url ? c : DEFAULT_CINEMA
}

// Bouton « Séances au … » : ouvre la page du cinéma (horaires et réservation sur le site du cinéma)
export function CinemaLink({ className = '' }) {
  const cinema = useMyCinema()
  return (
    <a className={`btn cinema-link ${className}`} href={cinema.url} target="_blank" rel="noopener noreferrer">
      <IconClapper size={18} /> Séances au {cinema.name}
    </a>
  )
}

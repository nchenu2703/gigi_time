import { IconHome, IconCalendar, IconCompass, IconLibrary, IconStats } from './Icons.jsx'
import { go } from '../lib/hooks.js'

export const TABS = [
  { id: 'accueil', label: 'Accueil', Icon: IconHome },
  { id: 'calendrier', label: 'Calendrier', Icon: IconCalendar },
  { id: 'decouvrir', label: 'Découvrir', Icon: IconCompass },
  { id: 'bibliotheque', label: 'Bibliothèque', Icon: IconLibrary },
  { id: 'stats', label: 'Stats', Icon: IconStats }
]

export function TabBar({ current }) {
  return (
    <nav className="tabbar">
      {TABS.map(({ id, label, Icon }) => (
        <button key={id} className={`tab ${current === id ? 'active' : ''}`} onClick={() => go(id)}>
          <Icon size={22} />
          <span>{label}</span>
        </button>
      ))}
    </nav>
  )
}

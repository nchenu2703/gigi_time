import { useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Header, Empty } from '../components/Header.jsx'
import { PosterCard } from '../components/Poster.jsx'
import { Sheet } from '../components/Sheet.jsx'
import { IconSearch, IconPlus, IconChevron, IconTicket } from '../components/Icons.jsx'
import { useLibrary, go } from '../lib/hooks.js'
import { db } from '../lib/db.js'
import { createList, setCinema as saveCinema } from '../lib/actions.js'
import { STATUS_LABELS } from '../lib/progress.js'

const SEGMENTS = [
  { id: 'tv', label: 'Séries' },
  { id: 'movie', label: 'Films' },
  { id: 'a_voir', label: 'À voir' },
  { id: 'listes', label: 'Listes' }
]

const TV_STATUSES = ['tous', 'en_cours', 'termine', 'abandonnee']
const SORTS = { recent: 'Récents', name: 'A → Z', count: 'Plus revus' }

export function Library() {
  const library = useLibrary()
  const lists = useLiveQuery(() => db.lists.toArray(), [])
  const [segment, setSegment] = useState(() => sessionStorage.getItem('lib-segment') || 'tv')
  const [status, setStatus] = useState('tous')
  const [genre, setGenre] = useState('')
  const [cinema, setCinema] = useState(false)
  const [sort, setSort] = useState('recent')
  const [newList, setNewList] = useState(null)

  const pick = (s) => {
    setSegment(s)
    setGenre('')
    sessionStorage.setItem('lib-segment', s)
  }

  const base = useMemo(() => {
    if (!library) return []
    if (segment === 'a_voir') return library.filter((t) => t.status === 'a_voir')
    if (segment === 'movie') return library.filter((t) => t.type === 'movie' && t.status === 'vu')
    if (segment === 'tv') return library.filter((t) => t.type === 'tv' && t.status !== 'a_voir')
    return []
  }, [library, segment])

  const genres = useMemo(() => {
    const map = new Map()
    for (const t of base) for (const g of t.genres || []) map.set(g.id, g.name)
    return [...map].sort((a, b) => a[1].localeCompare(b[1], 'fr'))
  }, [base])

  const items = useMemo(() => {
    let out = base
    if (segment === 'tv' && status !== 'tous') out = out.filter((t) => t.status === status)
    if (genre) out = out.filter((t) => (t.genres || []).some((g) => String(g.id) === genre))
    if (segment === 'movie' && cinema) out = out.filter((t) => t.cinema)
    const sorters = {
      recent: (a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''),
      name: (a, b) => a.name.localeCompare(b.name, 'fr'),
      count: (a, b) => b.count - a.count
    }
    return [...out].sort(sorters[sort])
  }, [base, segment, status, genre, cinema, sort])

  if (!library) return null

  async function saveList() {
    if (!newList?.trim()) return
    const id = await createList(newList)
    setNewList(null)
    go(`liste/${id}`)
  }

  return (
    <>
      <Header title="Bibliothèque" />
      <button className="search-trigger" onClick={() => go('recherche')}>
        <IconSearch size={18} /> Rechercher un film ou une série
      </button>

      <div className="segments">
        {SEGMENTS.map((s) => (
          <button key={s.id} className={segment === s.id ? 'active' : ''} onClick={() => pick(s.id)}>
            {s.label}
          </button>
        ))}
      </div>

      {segment === 'listes' ? (
        <section className="section">
          <div className="rows">
            {(lists || []).map((l) => (
              <button key={l.id} className="row" onClick={() => go(`liste/${l.id}`)}>
                <span className="row-main">
                  <span className="strong">{l.name}</span>
                  <span className="muted small">{(l.items || []).length} titre(s)</span>
                </span>
                <IconChevron size={18} />
              </button>
            ))}
          </div>
          <button className="btn" onClick={() => setNewList('')}>
            <IconPlus size={18} /> Nouvelle liste
          </button>
          <Sheet open={newList !== null} onClose={() => setNewList(null)} title="Nouvelle liste">
            <input className="input" autoFocus placeholder="Ex. : Films de Noël" value={newList || ''} onChange={(e) => setNewList(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && saveList()} />
            <div className="sheet-actions">
              <button className="btn btn-primary" onClick={saveList} disabled={!newList?.trim()}>
                Créer
              </button>
            </div>
          </Sheet>
        </section>
      ) : (
        <>
          <div className="filters">
            {segment === 'tv' &&
              TV_STATUSES.map((s) => (
                <button key={s} className={`chip ${status === s ? 'active' : ''}`} onClick={() => setStatus(s)}>
                  {s === 'tous' ? 'Toutes' : STATUS_LABELS[s]}
                </button>
              ))}
            {segment === 'movie' && (
              <button className={`chip ${cinema ? 'active' : ''}`} onClick={() => setCinema(!cinema)}>
                Vus au ciné
              </button>
            )}
            {genres.length > 0 && (
              <select className="chip select" value={genre} onChange={(e) => setGenre(e.target.value)}>
                <option value="">Tous les genres</option>
                {genres.map(([id, name]) => (
                  <option key={id} value={id}>
                    {name}
                  </option>
                ))}
              </select>
            )}
            <select className="chip select" value={sort} onChange={(e) => setSort(e.target.value)}>
              {Object.entries(SORTS).map(([id, label]) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
            </select>
          </div>

          {items.length === 0 ? (
            <Empty title="Rien ici pour l'instant">Utilise la recherche pour ajouter des titres.</Empty>
          ) : (
            <div className="grid">
              {items.map((t) => (
                <PosterCard
                  key={t.key}
                  title={t.name}
                  path={t.poster}
                  onClick={() => go(`titre/${t.type}/${t.tmdbId}`)}
                  subtitle={subtitleOf(t)}
                  badge={t.count > 1 ? `×${t.count}` : null}
                  progress={t.type === 'tv' && t.status === 'en_cours' ? t.progress.percent : null}
                  toggle={
                    t.type === 'movie' && t.views.length > 0
                      ? { on: !!t.cinema, onToggle: () => saveCinema(t.key, !t.cinema), label: t.cinema ? 'Vu au ciné (retirer)' : 'Marquer vu au ciné', icon: <IconTicket size={16} /> }
                      : null
                  }
                />
              ))}
            </div>
          )}
        </>
      )}
    </>
  )
}

function subtitleOf(t) {
  if (t.status === 'a_voir') return t.type === 'tv' ? 'Série' : 'Film'
  if (t.type === 'movie') return t.year
  return STATUS_LABELS[t.status]
}

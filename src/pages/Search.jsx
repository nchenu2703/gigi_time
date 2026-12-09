import { useEffect, useRef, useState } from 'react'
import { Header } from '../components/Header.jsx'
import { Poster } from '../components/Poster.jsx'
import { DateChoiceSheet } from '../components/Sheet.jsx'
import { IconSearch, IconCheck, IconBookmark, IconPlus } from '../components/Icons.jsx'
import { searchTitles, resultName, resultYear } from '../lib/tmdb.js'
import { titleKey, today } from '../lib/db.js'
import { addTitle, quickWatched, setCinema } from '../lib/actions.js'
import { go, useLibrary } from '../lib/hooks.js'
import { epLabel } from '../lib/progress.js'

// GT-11 : recherche TMDB, ajout en un geste, « Vu en entier » depuis les résultats
export function Search() {
  const [query, setQuery] = useState(() => sessionStorage.getItem('search-q') || '')
  const [results, setResults] = useState([])
  const [error, setError] = useState(null)
  const [loading, setLoading] = useState(false)
  const [pending, setPending] = useState(null) // résultat en attente du choix de date
  const [busy, setBusy] = useState(new Set())
  const inputRef = useRef(null)
  // Bibliothèque avec la progression de chaque titre
  const library = useLibrary()
  const byKey = new Map((library || []).map((t) => [t.key, t]))
  // Vu : film vu au moins une fois ; série vue en entier (tous les épisodes sortis)
  const isSeen = (t) => !!t && (t.type === 'movie' ? t.views.length > 0 : t.progress.fullWatches >= 1)
  // Avancement d'une série commencée mais pas finie, affiché sous le bouton
  const progressLine = (t) => {
    if (!t || t.type !== 'tv' || !['en_cours', 'abandonnee'].includes(t.status)) return null
    const p = t.progress
    return `${t.status === 'abandonnee' ? 'Abandonnée · ' : ''}${p.percent} %${p.next ? ` · à voir ${epLabel(p.next)}` : ''}`
  }


  useEffect(() => {
    inputRef.current?.focus()
  }, [])

  useEffect(() => {
    sessionStorage.setItem('search-q', query)
    const q = query.trim()
    if (q.length < 2) {
      setResults([])
      return
    }
    setLoading(true)
    let alive = true // ignore les réponses d'une recherche déjà remplacée
    const timer = setTimeout(async () => {
      try {
        const found = await searchTitles(q, 'all')
        if (!alive) return
        setResults(found)
        setError(null)
      } catch (err) {
        if (alive) setError(err.message)
      } finally {
        if (alive) setLoading(false)
      }
    }, 350)
    return () => {
      alive = false
      clearTimeout(timer)
    }
  }, [query])

  async function run(r, fn) {
    const k = titleKey(r.media_type, r.id)
    setBusy((b) => new Set(b).add(k))
    try {
      await fn()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy((b) => {
        const n = new Set(b)
        n.delete(k)
        return n
      })
    }
  }

  return (
    <>
      <Header back title="Rechercher" right={<span />} />
      <label className="search-field">
        <IconSearch size={18} />
        <input ref={inputRef} type="search" placeholder="Titre d'un film ou d'une série" value={query} onChange={(e) => setQuery(e.target.value)} />
      </label>
      {error && <p className="error">{error}</p>}
      {loading && results.length === 0 && <p className="muted center">Recherche…</p>}

      <div className="rows">
        {results.map((r) => {
          const k = titleKey(r.media_type, r.id)
          const t = byKey.get(k)
          const inLib = !!t
          const seen = isSeen(t)
          const progress = progressLine(t)
          const isBusy = busy.has(k)
          return (
            <div key={k} className="row">
              <button className="row-link" onClick={() => go(`titre/${r.media_type}/${r.id}`)}>
                <Poster path={r.poster_path} name={resultName(r)} size="w92" className="poster-xs" />
                <span className="row-main">
                  <span className="strong">{resultName(r)}</span>
                  <span className="muted small">
                    {r.media_type === 'tv' ? 'Série' : 'Film'}
                    {resultYear(r) && ` · ${resultYear(r)}`}
                  </span>
                </span>
              </button>
              <div className="row-side">
              <div className="row-actions">
                {!inLib && (
                  <button className="icon-btn small" disabled={isBusy} title="Ajouter à « À voir »" aria-label="Ajouter à voir" onClick={() => run(r, () => addTitle(r.media_type, r.id))}>
                    <IconBookmark size={18} />
                  </button>
                )}
                {/* + : pas encore vu (en entier pour une série) ; ✓ : déjà vu. Un appui ajoute un visionnage complet. */}
                <button className={`btn btn-small ${seen ? 'btn-seen' : 'btn-primary'}`} disabled={isBusy} onClick={() => setPending(r)}>
                  {seen ? <IconCheck size={16} /> : <IconPlus size={16} />} {r.media_type === 'tv' ? 'Vu en entier' : 'Vu'}
                </button>
              </div>
              {progress && <span className="row-progress">{progress}</span>}
              </div>
            </div>
          )
        })}
      </div>

      <DateChoiceSheet
        open={!!pending}
        label={pending ? resultName(pending) : ''}
        onClose={() => setPending(null)}
        withCinema={pending?.media_type === 'movie'}
        onChoose={(choice, { cinema }) => {
          const r = pending
          setPending(null)
          run(r, async () => {
            const t = await quickWatched(r.media_type, r.id, choice === 'today' ? today() : null)
            if (cinema) await setCinema(t.key, true)
          })
        }}
      />
    </>
  )
}

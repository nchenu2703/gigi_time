import { useMemo, useState } from 'react'
import { Header, Empty } from '../components/Header.jsx'
import { Poster, PosterCard } from '../components/Poster.jsx'
import { IconCheck, IconChevron, IconSearch } from '../components/Icons.jsx'
import { useLibrary, useSagas, useEvents, useAsync, go } from '../lib/hooks.js'
import { addView, quickWatched } from '../lib/actions.js'
import { epLabel } from '../lib/progress.js'
import { countdown, frDate } from '../lib/format.js'
import { sagaName } from '../lib/sagas.js'
import { nextPerTitle } from '../lib/upcoming.js'
import { topGenres } from '../lib/taste.js'
import { tmdb } from '../lib/tmdb.js'
import { today } from '../lib/db.js'

export function Home() {
  const library = useLibrary()
  const { data: sagas } = useSagas(library)
  const { data: events } = useEvents(library, sagas)
  const [busy, setBusy] = useState(null)

  const inProgress = useMemo(
    () => (library || []).filter((t) => t.type === 'tv' && t.status === 'en_cours').sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || '')),
    [library]
  )
  const sagasInProgress = useMemo(() => (sagas || []).filter((s) => s.status === 'en_cours'), [sagas])
  const upcoming = useMemo(() => nextPerTitle(events || []).slice(0, 8), [events])
  const toWatch = useMemo(() => (library || []).filter((t) => t.status === 'a_voir').slice(0, 12), [library])
  const recent = useMemo(
    () => (library || []).filter((t) => t.views.length).sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || '')).slice(0, 12),
    [library]
  )
  const suggestions = useUpcomingSuggestions(library)

  if (!library) return null

  async function run(key, fn) {
    setBusy(key)
    try {
      await fn()
    } finally {
      setBusy(null)
    }
  }

  return (
    <>
      <Header title="Gigi time" />
      <button className="search-trigger" onClick={() => go('recherche')}>
        <IconSearch size={18} /> Rechercher un film ou une série
      </button>
      {library.length === 0 && (
        <Empty title="Ta bibliothèque est vide">
          <p>Ajoute ce que tu as déjà vu pour retrouver tes séries en cours ici.</p>
          <div className="stack">
            <button className="btn btn-primary" onClick={() => go('demarrage')}>
              Démarrage rapide
            </button>
            <button className="btn" onClick={() => go('recherche')}>
              Rechercher un titre
            </button>
          </div>
        </Empty>
      )}

      {(inProgress.length > 0 || sagasInProgress.length > 0) && (
        <section className="section">
          <h2 className="section-title">En cours</h2>
          <div className="cards">
            {inProgress.map((t) => (
              <ProgressCard
                key={t.key}
                poster={t.poster}
                name={t.name}
                line={`À voir : ${epLabel(t.progress.next)}`}
                percent={t.progress.percent}
                onOpen={() => go(`titre/tv/${t.tmdbId}`)}
                busy={busy === t.key}
                checkLabel={t.progress.next ? `${epLabel(t.progress.next)} vu` : null}
                onCheck={() => run(t.key, () => addView(t.key, t.progress.next.s, t.progress.next.e, t.episodeRuntime))}
              />
            ))}
            {sagasInProgress.map((s) => (
              <ProgressCard
                key={`saga-${s.id}`}
                poster={s.poster}
                name={sagaName(s.name)}
                tag="Saga"
                line={`${s.seen}/${s.released} · À voir : ${s.next.title}`}
                percent={Math.round((s.seen / s.released) * 100)}
                onOpen={() => go(`titre/movie/${s.next.id}`)}
                busy={busy === `saga-${s.id}`}
                checkLabel={`${s.next.title} vu`}
                onCheck={() => run(`saga-${s.id}`, () => quickWatched('movie', s.next.id, today()))}
              />
            ))}
          </div>
        </section>
      )}

      {upcoming.length > 0 && (
        <section className="section">
          <div className="row-between">
            <h2 className="section-title">Prochaines sorties</h2>
            <button className="link" onClick={() => go('calendrier')}>
              Calendrier <IconChevron size={14} />
            </button>
          </div>
          <div className="rows">
            {upcoming.map((e) => (
              <button key={e.key} className="row" onClick={() => go(`titre/${e.type}/${e.tmdbId}`)}>
                <Poster path={e.poster} name={e.name} size="w92" className="poster-xs" />
                <span className="row-main">
                  <span className="strong">{e.name}</span>
                  <span className="muted small">
                    {e.label} · {frDate(e.date)}
                  </span>
                </span>
                <span className="pill">{countdown(e.date)}</span>
              </button>
            ))}
          </div>
        </section>
      )}

      {suggestions.length > 0 && (
        <section className="section">
          <h2 className="section-title">Bientôt au cinéma, pour toi</h2>
          <div className="hscroll">
            {suggestions.map((m) => (
              <PosterCard key={m.id} title={m.title} subtitle={frDate(m.release_date)} path={m.poster_path} onClick={() => go(`titre/movie/${m.id}`)} />
            ))}
          </div>
        </section>
      )}

      {recent.length > 0 && (
        <section className="section">
          <h2 className="section-title">Récemment vus</h2>
          <div className="hscroll">
            {recent.map((t) => (
              <PosterCard key={t.key} title={t.name} subtitle={t.type === 'tv' ? 'Série' : t.year} path={t.poster} onClick={() => go(`titre/${t.type}/${t.tmdbId}`)} />
            ))}
          </div>
        </section>
      )}

      {toWatch.length > 0 && (
        <section className="section">
          <h2 className="section-title">À voir</h2>
          <div className="hscroll">
            {toWatch.map((t) => (
              <PosterCard key={t.key} title={t.name} subtitle={t.year} path={t.poster} onClick={() => go(`titre/${t.type}/${t.tmdbId}`)} />
            ))}
          </div>
        </section>
      )}
    </>
  )
}

function ProgressCard({ poster, name, tag, line, percent, onOpen, onCheck, checkLabel, busy }) {
  return (
    <div className="progress-card">
      <button className="progress-card-main" onClick={onOpen}>
        <Poster path={poster} name={name} size="w185" className="poster-sm" />
        <div className="progress-card-info">
          <span className="strong">
            {name} {tag && <span className="tag">{tag}</span>}
          </span>
          <span className="muted small ellipsis">
            {line} · {percent} %
          </span>
          <span className="bar">
            <span style={{ width: `${percent}%` }} />
          </span>
        </div>
      </button>
      {checkLabel && (
        <button className="round-btn" disabled={busy} onClick={onCheck} aria-label={checkLabel}>
          <IconCheck />
        </button>
      )}
    </div>
  )
}

// GT-23 : films à venir en France dans les genres qu'il regarde le plus
function useUpcomingSuggestions(library) {
  const genres = library ? topGenres(library, 'movie', 3) : []
  const libKeys = new Set((library || []).map((t) => t.key))
  const { data } = useAsync(async () => {
    if (!library) return []
    const pages = await Promise.all([1, 2, 3].map((p) => tmdb.upcomingMovies(p).catch(() => null)))
    const seen = new Set()
    return pages
      .flatMap((p) => p?.results || [])
      .filter((m) => m.release_date >= today() && !seen.has(m.id) && seen.add(m.id))
      .filter((m) => !genres.length || (m.genre_ids || []).some((g) => genres.includes(g)))
      .sort((a, b) => a.release_date.localeCompare(b.release_date))
  }, [genres.join(','), !!library])
  return (data || []).filter((m) => !libKeys.has(`movie-${m.id}`)).slice(0, 12)
}

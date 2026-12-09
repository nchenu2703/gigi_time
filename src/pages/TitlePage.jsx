import { useEffect, useMemo, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Header } from '../components/Header.jsx'
import { Poster } from '../components/Poster.jsx'
import { Sheet, DateChoiceSheet } from '../components/Sheet.jsx'
import { ListsSheet } from '../components/ListsSheet.jsx'
import { EpisodeRow } from '../components/EpisodeRow.jsx'
import { WhereToWatch, useMyPlatformIds, useNowPlaying } from '../components/Providers.jsx'
import { CinemaLink } from '../components/CinemaLink.jsx'
import { IconPlus, IconMinus, IconList, IconTrash, IconTicket, IconChevron, IconBookmark, IconCheck } from '../components/Icons.jsx'
import { db, titleKey, today } from '../lib/db.js'
import { tmdb, img } from '../lib/tmdb.js'
import { useSetting, go } from '../lib/hooks.js'
import { toTitle, syncTitle, addView, removeLastView, setAbandoned, setCinema, setViewDate, removeTitle, removeViews, restoreViews, watchOnceMore, watchOnceLess } from '../lib/actions.js'
import { seriesProgress, airedEpisodes, countByEpisode, epKey, epLabel, STATUS_LABELS, formatDuration, movieStatus, completion } from '../lib/progress.js'
import { frDate } from '../lib/format.js'

const RESYNC_AFTER = 12 * 60 * 60 * 1000

// GT-12 / GT-13 : fiche d'un film ou d'une série
export function TitlePage({ type, id }) {
  const key = titleKey(type, id)
  const title = useLiveQuery(() => db.titles.get(key), [key])
  const views = useLiveQuery(() => db.views.where('titleKey').equals(key).toArray(), [key])
  const antiSpoiler = useSetting('antiSpoiler', true)
  const platforms = useMyPlatformIds() || []
  const nowPlaying = useNowPlaying()
  const [details, setDetails] = useState(null)
  const [error, setError] = useState(null)
  const [sheet, setSheet] = useState(null) // 'lists' | 'delete'
  const [undo, setUndo] = useState(null) // {label, run, extra} : action annulable après un ajout ou un retrait groupé

  // Détails TMDB (résumé, casting) ; met aussi à jour la fiche si elle est ancienne
  useEffect(() => {
    let alive = true
    ;(async () => {
      try {
        const existing = await db.titles.get(key)
        if (existing && Date.now() - new Date(existing.syncedAt || 0).getTime() > RESYNC_AFTER) {
          await tmdb.invalidate(`/${type}/${id}?`)
          const { details } = await syncTitle(type, id)
          if (alive) setDetails(details)
        } else {
          const d = type === 'movie' ? await tmdb.movie(id) : await tmdb.tv(id)
          if (alive) setDetails(d)
        }
      } catch (err) {
        if (alive) setError(err.message)
      }
    })()
    return () => {
      alive = false
    }
  }, [key, type, id])

  const info = title || (details ? toTitle(type, details) : null)
  const ensure = async () => {
    if (!(await db.titles.get(key))) await syncTitle(type, id)
  }

  // Compteur « vu en entier » d'une série (season = null) ou d'une saison.
  // + : on demande d'abord quand (aujourd'hui ou date inconnue) ; − : immédiat, annulable.
  const [pendingPlus, setPendingPlus] = useState(undefined) // undefined = fermé ; null = série ; n = saison n
  async function changeWatch(season, delta) {
    if (delta > 0) return setPendingPlus(season)
    const rows = await watchOnceLess(key, season)
    const what = season === null ? 'Série' : `Saison ${season}`
    if (rows.length) setUndo({ label: `${what} : un visionnage retiré`, run: () => restoreViews(rows) })
  }
  async function confirmPlus(choice) {
    const season = pendingPlus
    setPendingPlus(undefined)
    await ensure()
    const ids = await watchOnceMore(key, season, choice === 'today' ? today() : null)
    if (!ids.length) return
    const what = season === null ? 'Série' : `Saison ${season}`
    setUndo({ label: `${what} vue (${ids.length} épisode${ids.length > 1 ? 's' : ''})`, run: () => removeViews(ids) })
  }


  if (!info) {
    return (
      <>
        <Header back />
        {error ? <p className="error">{error}</p> : <p className="muted center">Chargement…</p>}
      </>
    )
  }

  const cast = (details?.credits?.cast || []).slice(0, 8)

  return (
    <>
      <div className="hero" style={info.backdrop ? { backgroundImage: `url(${img(info.backdrop, 'w780')})` } : undefined}>
        <Header back right={<span />} />
      </div>
      <div className="title-head">
        <Poster path={info.poster} name={info.name} className="poster-md" />
        <div className="title-head-info">
          <h1 className="title-name">{info.name}</h1>
          <p className="muted small">
            {[type === 'tv' ? 'Série' : 'Film', info.year, type === 'movie' && info.runtime ? formatDuration(info.runtime) : null].filter(Boolean).join(' · ')}
          </p>
          <p className="muted small">{(info.genres || []).map((g) => g.name).join(', ')}</p>
          {info.collection && <p className="pill">Saga : {info.collection.name}</p>}
        </div>
      </div>

      {type === 'movie' ? (
        <MovieBlock info={info} inLibrary={!!title} views={views || []} ensure={ensure} />
      ) : (
        <SeriesBlock info={info} inLibrary={!!title} views={views || []} ensure={ensure} antiSpoiler={antiSpoiler} onWatch={changeWatch} />
      )}

      {type === 'movie' && nowPlaying?.has(id) && (
        <section className="section">
          <h2 className="section-title">Au cinéma en ce moment</h2>
          <CinemaLink className="btn-primary" />
        </section>
      )}

      {details && (
        <section className="section">
          <h2 className="section-title">Où regarder</h2>
          <WhereToWatch data={details['watch/providers']} platforms={platforms} />
        </section>
      )}

      {info.overview && (
        <section className="section">
          <h2 className="section-title">Résumé</h2>
          <p className="overview">{info.overview}</p>
        </section>
      )}

      {cast.length > 0 && (
        <section className="section">
          <h2 className="section-title">Casting</h2>
          <div className="hscroll">
            {cast.map((c) => (
              <div key={c.credit_id || c.id} className="cast">
                <Poster path={c.profile_path} name={c.name} size="w185" className="poster-round" />
                <span className="small strong">{c.name}</span>
                <span className="muted small">{c.character}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="section title-tools">
        <button className="btn" onClick={() => setSheet('lists')}>
          <IconList size={18} /> Listes
        </button>
        {title && (
          <button className="btn btn-danger" onClick={() => setSheet('delete')}>
            <IconTrash size={18} /> Retirer
          </button>
        )}
      </section>

      <ListsSheet open={sheet === 'lists'} onClose={() => setSheet(null)} titleKey={key} ensureInLibrary={ensure} />

      <Sheet open={sheet === 'delete'} onClose={() => setSheet(null)} title="Retirer de la bibliothèque ?">
        <p className="muted">Tous les visionnages de « {info.name} » seront supprimés.</p>
        <div className="sheet-actions">
          <button
            className="btn btn-danger"
            onClick={async () => {
              await removeTitle(key)
              setSheet(null)
              go('bibliotheque')
            }}
          >
            Retirer
          </button>
          <button className="btn btn-ghost" onClick={() => setSheet(null)}>
            Annuler
          </button>
        </div>
      </Sheet>

      <DateChoiceSheet
        open={pendingPlus !== undefined}
        label={pendingPlus === null ? 'Série vue en entier' : `Saison ${pendingPlus} vue en entier`}
        onClose={() => setPendingPlus(undefined)}
        onChoose={(choice) => confirmPlus(choice)}
      />

      <UndoBar undo={undo} onDone={() => setUndo(null)} />

      <p className="credit muted small">Données fournies par TMDB</p>
    </>
  )
}

// --- Film : compteur, dates de visionnage, « Vu au ciné » ---
function MovieBlock({ info, inLibrary, views, ensure }) {
  const sorted = [...views].sort((a, b) => b.id - a.id)
  const status = movieStatus(views)

  async function plus() {
    await ensure()
    await addView(info.key, 0, 0, info.runtime)
  }

  return (
    <section className="section">
      <div className="counter-card">
        <div>
          <span className="strong">{status === 'vu' ? `Vu ${views.length} fois` : inLibrary ? 'À voir' : 'Pas encore vu'}</span>
          <span className="muted small">{status === 'vu' ? formatDuration(views.length * info.runtime) + ' au total' : 'Appuie sur + après l’avoir vu'}</span>
        </div>
        <div className="counter">
          <button className="mini-btn lg" disabled={!views.length} onClick={() => removeLastView(info.key, 0, 0)} aria-label="Retirer un visionnage">
            <IconMinus size={18} />
          </button>
          <span className="count lg">{views.length}</span>
          <button className="mini-btn lg primary" onClick={plus} aria-label="Ajouter un visionnage">
            <IconPlus size={18} />
          </button>
        </div>
      </div>

      {!inLibrary && (
        <button className="btn" onClick={ensure}>
          <IconBookmark size={18} /> Ajouter à « À voir »
        </button>
      )}

      {inLibrary && (
        <label className="toggle-row">
          <span>
            <IconTicket size={18} /> Vu au ciné
          </span>
          <input type="checkbox" className="switch" checked={!!info.cinema} onChange={(e) => setCinema(info.key, e.target.checked)} />
        </label>
      )}

      {sorted.length > 0 && (
        <div className="rows dates">
          {sorted.map((v, i) => (
            <div key={v.id} className="row">
              <span className="row-main small">Visionnage {sorted.length - i}</span>
              <input type="date" className="date-input" value={v.date || ''} max={today()} onChange={(e) => setViewDate(v.id, e.target.value)} />
              {!v.date && <span className="muted small">Date inconnue</span>}
            </div>
          ))}
        </div>
      )}
    </section>
  )
}

// --- Série : progression, saisons, épisodes ---
function SeriesBlock({ info, inLibrary, views, ensure, antiSpoiler, onWatch }) {
  const p = seriesProgress(info, views)
  const counts = useMemo(() => countByEpisode(views), [views])
  const aired = useMemo(() => new Set(airedEpisodes(info).map((ep) => epKey(ep.s, ep.e))), [info])
  const [open, setOpen] = useState(() => p.next?.s ?? null)

  return (
    <section className="section">
      <div className="counter-card col">
        <div className="row-between">
          <span className="strong">{STATUS_LABELS[p.status]}</span>
          <span className="muted small">
            {p.watched}/{p.aired} épisodes
          </span>
        </div>
        <span className="bar">
          <span style={{ width: `${p.percent}%` }} />
        </span>
        {p.aired > 0 && <WatchCounter label="Série vue en entier" level={p.fullWatches} onMinus={() => onWatch(null, -1)} onPlus={() => onWatch(null, 1)} />}
        {p.next && p.status !== 'abandonnee' && (
          <button
            className="btn btn-primary"
            onClick={async () => {
              await ensure()
              await addView(info.key, p.next.s, p.next.e, info.episodeRuntime)
            }}
          >
            <IconCheck size={18} /> {epLabel(p.next)} vu
          </button>
        )}
        {info.nextAir?.date && (
          <span className="muted small">
            Prochain épisode : {epLabel(info.nextAir)} le {frDate(info.nextAir.date)}
          </span>
        )}
      </div>

      <div className="title-tools">
        {!inLibrary && (
          <button className="btn" onClick={ensure}>
            <IconBookmark size={18} /> À voir
          </button>
        )}
        {inLibrary && views.length > 0 && (
          <button className="btn btn-ghost" onClick={() => setAbandoned(info.key, !info.abandoned)}>
            {info.abandoned ? 'Reprendre la série' : 'Abandonner'}
          </button>
        )}
      </div>

      <div className="seasons">
        {(info.seasons || []).map((s) => (
          <Season
            key={s.n}
            info={info}
            season={s}
            open={open === s.n}
            onToggle={() => setOpen(open === s.n ? null : s.n)}
            counts={counts}
            aired={aired}
            antiSpoiler={antiSpoiler}
            ensure={ensure}
            views={views}
            onWatch={(delta) => onWatch(s.n, delta)}
          />
        ))}
      </div>
    </section>
  )
}

function Season({ info, season, open, onToggle, counts, aired, antiSpoiler, ensure, views, onWatch }) {
  const [episodes, setEpisodes] = useState(null)
  const airedHere = [...aired].filter((k) => k.startsWith(`${season.n}-`))
  const seenHere = airedHere.filter((k) => (counts.get(k) || 0) > 0).length
  const level = completion(info, views, season.n).level

  useEffect(() => {
    if (!open || episodes) return
    tmdb
      .season(info.tmdbId, season.n)
      .then((d) => setEpisodes(d?.episodes || []))
      .catch(() =>
        // Hors ligne : liste minimale à partir du nombre d'épisodes
        setEpisodes(Array.from({ length: season.count }, (_, i) => ({ episode_number: i + 1, name: `Épisode ${i + 1}` })))
      )
  }, [open, episodes, info.tmdbId, season.n, season.count])

  return (
    <div className={`season ${open ? 'open' : ''}`}>
      <div className="season-head">
        <button className="season-toggle" onClick={onToggle}>
          <IconChevron size={18} className="chevron" />
          <span className="strong">{season.name || `Saison ${season.n}`}</span>
          <span className="muted small">
            {seenHere}/{airedHere.length || season.count}
          </span>
        </button>
        {airedHere.length > 0 && <WatchCounter compact level={level} onMinus={() => onWatch(-1)} onPlus={() => onWatch(1)} label={`Saison ${season.n} vue en entier`} />}
      </div>
      {open && (
        <div className="episodes">
          {!episodes && <p className="muted small center">Chargement…</p>}
          {episodes?.map((ep) => {
            const k = epKey(season.n, ep.episode_number)
            return (
              <EpisodeRow
                key={k}
                ep={ep}
                count={counts.get(k) || 0}
                aired={aired.has(k)}
                antiSpoiler={antiSpoiler}
                onAdd={async () => {
                  await ensure()
                  await addView(info.key, season.n, ep.episode_number, ep.runtime || info.episodeRuntime)
                }}
                onRemove={() => removeLastView(info.key, season.n, ep.episode_number)}
              />
            )
          })}
        </div>
      )}
    </div>
  )
}

// Bandeau « Annuler » affiché quelques secondes après une action groupée
function UndoBar({ undo, onDone }) {
  const done = useRef(onDone)
  done.current = onDone
  useEffect(() => {
    if (!undo) return
    const t = setTimeout(() => done.current(), 8000)
    return () => clearTimeout(t)
  }, [undo])
  if (!undo) return null
  return (
    <div className="undo-bar" role="status">
      <span>{undo.label}</span>
      <span className="undo-actions">
        {undo.extra && (
          <button
            className="link muted-link"
            onClick={async () => {
              await undo.extra.run()
              onDone()
            }}
          >
            {undo.extra.label}
          </button>
        )}
        <button
          className="link"
          onClick={async () => {
            await undo.run()
            onDone()
          }}
        >
          Annuler
        </button>
      </span>
    </div>
  )
}

// Compteur « vu en entier » : − N + (comme pour les épisodes)
function WatchCounter({ level, onMinus, onPlus, label, compact = false }) {
  return (
    <div className={`watch-counter ${compact ? 'compact' : ''}`} aria-label={label}>
      {!compact && <span className="small">{label}</span>}
      <span className="counter">
        <button className="mini-btn" disabled={level === 0} onClick={onMinus} aria-label="Retirer un visionnage complet">
          <IconMinus size={14} />
        </button>
        <span className="count">×{level}</span>
        <button className="mini-btn primary" onClick={onPlus} aria-label="Ajouter un visionnage complet">
          <IconPlus size={14} />
        </button>
      </span>
    </div>
  )
}

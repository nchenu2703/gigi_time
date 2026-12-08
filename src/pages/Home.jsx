import { useMemo, useState } from 'react'
import { Header, Empty } from '../components/Header.jsx'
import { Poster, PosterCard } from '../components/Poster.jsx'
import { IconCheck } from '../components/Icons.jsx'
import { useLibrary, go } from '../lib/hooks.js'
import { addView } from '../lib/actions.js'
import { epLabel } from '../lib/progress.js'
import { daysUntil, countdown, frDate } from '../lib/format.js'

export function Home() {
  const library = useLibrary()
  const [busy, setBusy] = useState(null)

  const inProgress = useMemo(
    () => (library || []).filter((t) => t.type === 'tv' && t.status === 'en_cours').sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || '')),
    [library]
  )

  // Prochains épisodes connus des séries suivies (V2 : sagas et suggestions en plus)
  const upcoming = useMemo(
    () =>
      (library || [])
        .filter((t) => t.type === 'tv' && t.nextAir?.date && !t.abandoned && t.views.length > 0 && daysUntil(t.nextAir.date) >= 0)
        .sort((a, b) => a.nextAir.date.localeCompare(b.nextAir.date)),
    [library]
  )

  const toWatch = useMemo(() => (library || []).filter((t) => t.status === 'a_voir').slice(0, 12), [library])

  if (!library) return null

  async function nextSeen(t) {
    setBusy(t.key)
    await addView(t.key, t.progress.next.s, t.progress.next.e, t.episodeRuntime)
    setBusy(null)
  }

  return (
    <>
      <Header title="Gigi time" />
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

      {inProgress.length > 0 && (
        <section className="section">
          <h2 className="section-title">En cours</h2>
          <div className="cards">
            {inProgress.map((t) => (
              <div key={t.key} className="progress-card">
                <button className="progress-card-main" onClick={() => go(`titre/tv/${t.tmdbId}`)}>
                  <Poster path={t.poster} name={t.name} size="w185" className="poster-sm" />
                  <div className="progress-card-info">
                    <span className="strong">{t.name}</span>
                    <span className="muted small">
                      À voir : {epLabel(t.progress.next)} · {t.progress.percent} %
                    </span>
                    <span className="bar">
                      <span style={{ width: `${t.progress.percent}%` }} />
                    </span>
                  </div>
                </button>
                {t.progress.next && (
                  <button className="round-btn" disabled={busy === t.key} onClick={() => nextSeen(t)} aria-label={`${epLabel(t.progress.next)} vu`}>
                    <IconCheck />
                  </button>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {upcoming.length > 0 && (
        <section className="section">
          <h2 className="section-title">Prochaines sorties</h2>
          <div className="rows">
            {upcoming.map((t) => (
              <button key={t.key} className="row" onClick={() => go(`titre/tv/${t.tmdbId}`)}>
                <Poster path={t.poster} name={t.name} size="w92" className="poster-xs" />
                <span className="row-main">
                  <span className="strong">{t.name}</span>
                  <span className="muted small">
                    {t.nextAir.e === 1 ? `Saison ${t.nextAir.s}` : epLabel(t.nextAir)} · {frDate(t.nextAir.date)}
                  </span>
                </span>
                <span className="pill">{countdown(t.nextAir.date)}</span>
              </button>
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

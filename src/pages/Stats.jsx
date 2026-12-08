import { useMemo, useState } from 'react'
import { Header, Empty } from '../components/Header.jsx'
import { Poster } from '../components/Poster.jsx'
import { IconChevron } from '../components/Icons.jsx'
import { useLibrary, useSagas, go } from '../lib/hooks.js'
import { formatDuration } from '../lib/progress.js'
import { computeStats, lastMonths, yearsWithViews } from '../lib/stats.js'
import { evaluateAchievements } from '../lib/achievements.js'
import { MONTHS } from '../lib/calendar.js'
import { today } from '../lib/db.js'
import { frDate } from '../lib/format.js'

const plural = (n, word) => `${n} ${word}${n > 1 ? 's' : ''}`
const hours = (min) => Math.round(min / 60)

// GT-26 : page de statistiques
export function Stats() {
  const library = useLibrary()
  const { data: sagas } = useSagas(library)
  const [period, setPeriod] = useState('tout')
  const now = today()
  const year = period === 'tout' ? null : Number(period)

  const years = useMemo(() => (library ? yearsWithViews(library) : []), [library])
  const s = useMemo(() => (library ? computeStats(library, year) : null), [library, year])
  const allTime = useMemo(() => (library ? computeStats(library) : null), [library])
  const achievements = useMemo(() => (library && allTime ? evaluateAchievements({ stats: allTime, library, sagas }) : []), [library, allTime, sagas])

  if (!s) return null

  const months = year ? Array.from({ length: 12 }, (_, i) => ({ month: `${year}-${String(i + 1).padStart(2, '0')}`, minutes: s.byMonth.get(`${year}-${String(i + 1).padStart(2, '0')}`) || 0 })) : lastMonths(s.byMonth, now)
  const unlocked = achievements.filter((a) => a.unlocked).length
  const bilanYear = Number(now.slice(0, 4))

  return (
    <>
      <Header title="Stats" />

      <div className="filters">
        <button className={`chip ${period === 'tout' ? 'active' : ''}`} onClick={() => setPeriod('tout')}>
          Depuis toujours
        </button>
        {years.map((y) => (
          <button key={y} className={`chip ${period === String(y) ? 'active' : ''}`} onClick={() => setPeriod(String(y))}>
            {y}
          </button>
        ))}
      </div>

      <div className="feature-cards">
        <button className="feature-card bilan" onClick={() => go(`bilan/${bilanYear}`)}>
          <span className="feature-kicker">Bilan</span>
          <span className="feature-title">Ton année {bilanYear}</span>
          <IconChevron size={18} />
        </button>
        <button className="feature-card" onClick={() => go('succes')}>
          <span className="feature-kicker">Succès</span>
          <span className="feature-title">
            {unlocked} / {achievements.length}
          </span>
          <IconChevron size={18} />
        </button>
      </div>

      {s.totalMinutes === 0 ? (
        <Empty title="Pas encore de visionnage sur cette période" />
      ) : (
        <>
          <div className="stat-hero">
            <span className="muted small">Temps total devant l'écran</span>
            <span className="stat-big">{formatDuration(s.totalMinutes)}</span>
            <span className="muted small">soit {(s.totalMinutes / 60 / 24).toFixed(1).replace('.', ',')} jours</span>
            <SplitBar movies={s.movieMinutes} shows={s.showMinutes} />
          </div>

          <div className="stat-grid">
            <Stat label="Films" value={plural(s.moviesSeen, 'film')} sub={plural(s.movieViews, 'visionnage')} />
            <Stat label="Séries" value={plural(s.episodes, 'épisode')} sub={`${plural(s.showsWatched, 'série')} · ${s.showsDone} terminée${s.showsDone > 1 ? 's' : ''}`} />
            <Stat label="Au ciné" value={plural(s.cinemaMovies, 'film')} sub={formatDuration(s.cinemaMinutes)} />
            <Stat label="Record en une journée" value={s.bestDay ? formatDuration(s.bestDay.minutes) : '—'} sub={s.bestDay ? frDate(s.bestDay.date) : 'Aucune date connue'} />
          </div>

          <section className="section">
            <h2 className="section-title">Heures par genre</h2>
            <HBars items={s.genres.slice(0, 8).map((g) => ({ label: g.name, value: g.minutes }))} format={(m) => `${hours(m)} h`} />
          </section>

          <section className="section">
            <h2 className="section-title">{year ? `Mois par mois en ${year}` : 'Les 12 derniers mois'}</h2>
            <MonthBars months={months} />
            {s.undated && <p className="muted small">Les visionnages sans date ne figurent pas dans ce graphique.</p>}
          </section>

          {s.topRewatched.length > 0 && (
            <section className="section">
              <h2 className="section-title">Les plus revus</h2>
              <div className="rows">
                {s.topRewatched.map(({ title: t, count }) => (
                  <TitleRow key={t.key} t={t} right={`×${count}`} />
                ))}
              </div>
            </section>
          )}

          {s.longestShows.length > 0 && (
            <section className="section">
              <h2 className="section-title">Les séries les plus regardées</h2>
              <div className="rows">
                {s.longestShows.map(({ title: t, minutes }) => (
                  <TitleRow key={t.key} t={t} right={formatDuration(minutes)} />
                ))}
              </div>
            </section>
          )}

          {s.topActors.length > 0 && (
            <section className="section">
              <h2 className="section-title">Les acteurs que tu as le plus vus</h2>
              <div className="hscroll">
                {s.topActors.map((a) => (
                  <div key={a.id} className="cast">
                    <Poster path={a.profile} name={a.name} size="w185" className="poster-round" />
                    <span className="small strong">{a.name}</span>
                    <span className="muted small">
                      {hours(a.minutes)} h · {plural(a.titles, 'titre')}
                    </span>
                  </div>
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </>
  )
}

function Stat({ label, value, sub }) {
  return (
    <div className="stat">
      <span className="muted small">{label}</span>
      <span className="stat-value">{value}</span>
      {sub && <span className="muted small">{sub}</span>}
    </div>
  )
}

// Répartition films / séries : deux segments étiquetés directement
function SplitBar({ movies, shows }) {
  const total = movies + shows || 1
  const pm = Math.round((movies / total) * 100)
  return (
    <div className="split">
      <div className="split-bar">
        {movies > 0 && <span className="split-movies" style={{ width: `${pm}%` }} />}
        {shows > 0 && <span className="split-shows" style={{ width: `${100 - pm}%` }} />}
      </div>
      <div className="split-legend small">
        <span>
          <i className="dot split-movies" /> Films {pm} %
        </span>
        <span>
          <i className="dot split-shows" /> Séries {100 - pm} %
        </span>
      </div>
    </div>
  )
}

// Barres horizontales, une seule couleur, valeur en fin de barre
function HBars({ items, format }) {
  const max = Math.max(1, ...items.map((i) => i.value))
  return (
    <div className="hbars">
      {items.map((i) => (
        <div key={i.label} className="hbar">
          <span className="hbar-label">{i.label}</span>
          <span className="hbar-track">
            <span className="hbar-fill" style={{ width: `${Math.max(2, (i.value / max) * 100)}%` }} />
          </span>
          <span className="hbar-value">{format(i.value)}</span>
        </div>
      ))}
    </div>
  )
}

// Barres verticales par mois : appui sur une barre = sa valeur ; le mois record est étiqueté
function MonthBars({ months }) {
  const max = Math.max(1, ...months.map((m) => m.minutes))
  const best = months.reduce((b, m) => (m.minutes > (b?.minutes || 0) ? m : b), null)
  const [active, setActive] = useState(null)
  const shown = active || best
  return (
    <div className="vbars-wrap">
      <p className="vbars-readout small">
        {shown ? (
          <>
            <span className="strong">{MONTHS[Number(shown.month.slice(5)) - 1]} {shown.month.slice(0, 4)}</span> : {hours(shown.minutes)} h{!active && ' (record)'}
          </>
        ) : (
          'Aucun visionnage daté'
        )}
      </p>
      <div className="vbars">
        {months.map((m) => (
          <button key={m.month} className={`vbar ${shown?.month === m.month ? 'on' : ''}`} onClick={() => setActive(m)} aria-label={`${m.month} : ${hours(m.minutes)} heures`}>
            <span className="vbar-track">
              <span className="vbar-fill" style={{ height: `${m.minutes ? Math.max(3, (m.minutes / max) * 100) : 0}%` }} />
            </span>
            <span className="vbar-label">{MONTHS[Number(m.month.slice(5)) - 1].slice(0, 1).toUpperCase()}</span>
          </button>
        ))}
      </div>
    </div>
  )
}

function TitleRow({ t, right }) {
  return (
    <button className="row" onClick={() => go(`titre/${t.type}/${t.tmdbId}`)}>
      <Poster path={t.poster} name={t.name} size="w92" className="poster-xs" />
      <span className="row-main">
        <span className="strong">{t.name}</span>
        <span className="muted small">{t.type === 'tv' ? 'Série' : 'Film'}</span>
      </span>
      <span className="pill">{right}</span>
    </button>
  )
}

import { useMemo } from 'react'
import { Header } from '../components/Header.jsx'
import { useLibrary } from '../lib/hooks.js'
import { formatDuration, totalMinutes } from '../lib/progress.js'

// Premiers chiffres ; la page complète (genres, évolution, tops, bilan, succès) arrive en V3 (GT-26 à GT-28)
export function Stats() {
  const library = useLibrary()

  const s = useMemo(() => {
    if (!library) return null
    const movies = library.filter((t) => t.type === 'movie')
    const shows = library.filter((t) => t.type === 'tv')
    const movieViews = movies.flatMap((t) => t.views)
    const episodeViews = shows.flatMap((t) => t.views)
    return {
      total: totalMinutes([...movieViews, ...episodeViews]),
      moviesMin: totalMinutes(movieViews),
      showsMin: totalMinutes(episodeViews),
      moviesSeen: movies.filter((t) => t.views.length > 0).length,
      movieViews: movieViews.length,
      episodes: episodeViews.length,
      showsDone: shows.filter((t) => t.status === 'termine').length,
      cinema: movies.filter((t) => t.cinema).length
    }
  }, [library])

  if (!s) return null

  return (
    <>
      <Header title="Stats" />
      <div className="stat-hero">
        <span className="muted small">Temps total devant l'écran</span>
        <span className="stat-big">{formatDuration(s.total)}</span>
        <span className="muted small">soit {(s.total / 60 / 24).toFixed(1).replace('.', ',')} jours</span>
      </div>
      <div className="stat-grid">
        <Stat label="Films" value={formatDuration(s.moviesMin)} sub={`${plural(s.moviesSeen, 'film')} · ${plural(s.movieViews, 'visionnage')}`} />
        <Stat label="Séries" value={formatDuration(s.showsMin)} sub={plural(s.episodes, 'épisode')} />
        <Stat label="Séries terminées" value={s.showsDone} />
        <Stat label="Vus au ciné" value={s.cinema} />
      </div>
      <div className="soon">
        <p className="strong">Bientôt (V3)</p>
        <p className="muted">Heures par genre, évolution par mois, tops, bilan de l'année et succès à débloquer.</p>
      </div>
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

const plural = (n, word) => `${n} ${word}${n > 1 ? 's' : ''}`

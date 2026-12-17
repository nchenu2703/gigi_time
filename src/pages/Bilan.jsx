import { useMemo, useState } from 'react'
import { Poster } from '../components/Poster.jsx'
import { Snow } from '../components/Snow.jsx'
import { IconClose } from '../components/Icons.jsx'
import { useLibrary, useSagas, go } from '../lib/hooks.js'
import { computeStats } from '../lib/stats.js'
import { evaluateAchievements, rankCount, TIERS } from '../lib/achievements.js'
import { formatDuration } from '../lib/progress.js'
import { MONTHS } from '../lib/calendar.js'
import { FRIEND_NAME, isChristmasSeason, isGiftLink } from '../config.js'

const nf = (n) => n.toLocaleString('fr-FR')

// GT-27 : bilan de l'année façon « Wrapped », en écrans successifs
export function Bilan({ year }) {
  const library = useLibrary()
  const { data: sagas } = useSagas(library)
  const [i, setI] = useState(0)

  const slides = useMemo(() => {
    if (!library) return null
    let s = computeStats(library, year)
    let scope = `en ${year}`
    // Moins de 10 h datées cette année (historique ajouté sans date) : bilan depuis toujours
    if (s.totalMinutes < 600) {
      s = computeStats(library)
      scope = 'depuis le début'
    }
    const fallback = scope === 'depuis le début'
    const ranks = evaluateAchievements({ stats: s, library, sagas, year: fallback ? null : year }).filter((a) => a.level > 0)
    const list = []

    list.push(
      <Slide key="intro" tone="a">
        <p className="kicker">Gigi time</p>
        <h1 className="huge">{(isGiftLink() ? `${FRIEND_NAME}, t` : 'T') + (scope === 'depuis le début' ? 'on bilan' : `on année ${year}`)}</h1>
        <p className="lead">Prêt à voir combien de temps tu as passé devant l'écran ?</p>
      </Slide>
    )
    list.push(
      <Slide key="total" tone="b">
        <p className="kicker">Tu as regardé {scope}</p>
        <p className="huge accent">{formatDuration(s.totalMinutes)}</p>
        <p className="lead">soit {(s.totalMinutes / 60 / 24).toFixed(1).replace('.', ',')} jours non-stop</p>
      </Slide>
    )
    list.push(
      <Slide key="counts" tone="c">
        <div className="duo">
          <div>
            <p className="huge accent">{nf(s.moviesSeen)}</p>
            <p className="lead">film{s.moviesSeen > 1 ? 's' : ''}</p>
          </div>
          <div>
            <p className="huge accent">{nf(s.episodes)}</p>
            <p className="lead">épisode{s.episodes > 1 ? 's' : ''}</p>
          </div>
        </div>
        {s.showsDone > 0 && <p className="lead">et {s.showsDone} série{s.showsDone > 1 ? 's' : ''} terminée{s.showsDone > 1 ? 's' : ''}</p>}
      </Slide>
    )
    if (s.genres.length) {
      list.push(
        <Slide key="genre" tone="d">
          <p className="kicker">Ton genre préféré</p>
          <p className="huge">{s.genres[0].name}</p>
          <ol className="podium">
            {s.genres.slice(0, 3).map((g) => (
              <li key={g.name}>
                {g.name} <span>{Math.round(g.minutes / 60)} h</span>
              </li>
            ))}
          </ol>
        </Slide>
      )
    }
    if (s.topRewatched.length) {
      const top = s.topRewatched[0]
      list.push(
        <Slide key="rewatch" tone="a">
          <p className="kicker">Ton coup de cœur</p>
          <Poster path={top.title.poster} name={top.title.name} size="w342" className="slide-poster" />
          <p className="big">{top.title.name}</p>
          <p className="lead">vu {top.count} fois</p>
        </Slide>
      )
    }
    if (s.longestShows.length) {
      const top = s.longestShows[0]
      list.push(
        <Slide key="show" tone="b">
          <p className="kicker">La série qui t'a le plus occupé</p>
          <Poster path={top.title.poster} name={top.title.name} size="w342" className="slide-poster" />
          <p className="big">{top.title.name}</p>
          <p className="lead">{formatDuration(top.minutes)}</p>
        </Slide>
      )
    }
    if (s.bestMonth) {
      list.push(
        <Slide key="month" tone="c">
          <p className="kicker">Ton mois le plus intense</p>
          <p className="huge cap">{MONTHS[Number(s.bestMonth.month.slice(5)) - 1]}</p>
          <p className="lead">{formatDuration(s.bestMonth.minutes)} de films et de séries</p>
        </Slide>
      )
    }
    if (s.cinemaMovies) {
      list.push(
        <Slide key="cine" tone="d">
          <p className="kicker">Dans les salles</p>
          <p className="huge accent">{s.cinemaMovies}</p>
          <p className="lead">film{s.cinemaMovies > 1 ? 's' : ''} vu{s.cinemaMovies > 1 ? 's' : ''} au ciné</p>
        </Slide>
      )
    }
    list.push(
      <Slide key="badges" tone="a">
        <p className="kicker">{fallback ? 'Tes succès' : `Tes succès ${year}`}</p>
        <p className="huge accent">{rankCount(ranks)}</p>
        <p className="lead">rang{rankCount(ranks) > 1 ? 's' : ''} obtenu{rankCount(ranks) > 1 ? 's' : ''}</p>
        <ul className="podium ranks">
          {[...ranks]
            .sort((a, b) => b.level - a.level)
            .slice(0, 5)
            .map((a) => (
              <li key={a.id}>
                {a.icon} {a.name} <span style={{ color: TIERS[a.level - 1].color, opacity: 1 }}>{TIERS[a.level - 1].name}</span>
              </li>
            ))}
        </ul>
      </Slide>
    )
    list.push(
      <Slide key="outro" tone="b">
        {isChristmasSeason() && <Snow />}
        <h1 className="huge">{isChristmasSeason() ? (isGiftLink() ? `Joyeux Noël ${FRIEND_NAME} !` : 'Joyeux Noël !') : 'À suivre…'}</h1>
        <p className="lead">Rendez-vous l'année prochaine pour un nouveau bilan.</p>
      </Slide>
    )
    return list
  }, [library, sagas, year])

  if (!slides) return null
  const close = () => go('stats')
  const next = () => (i < slides.length - 1 ? setI(i + 1) : close())
  const prev = () => setI(Math.max(0, i - 1))

  return (
    <div className="story">
      <div className="story-progress">
        {slides.map((_, k) => (
          <span key={k} className={k < i ? 'done' : k === i ? 'current' : ''} />
        ))}
      </div>
      <button className="story-close icon-btn" onClick={close} aria-label="Fermer">
        <IconClose size={20} />
      </button>
      <div className="story-tap prev" onClick={prev} />
      <div className="story-tap next" onClick={next} />
      {slides[i]}
    </div>
  )
}

function Slide({ tone, children }) {
  return <div className={`slide tone-${tone}`}>{children}</div>
}

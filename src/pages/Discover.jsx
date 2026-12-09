import { useMemo, useState } from 'react'
import { Header, Empty } from '../components/Header.jsx'
import { PosterCard } from '../components/Poster.jsx'
import { useLibrary, useAsync, usePlatforms, go } from '../lib/hooks.js'
import { tmdb, resultName, resultYear } from '../lib/tmdb.js'
import { useMyPlatformIds, useNowPlaying, useAvailability, PosterOverlay } from '../components/Providers.jsx'
import { watchStatus, streamingOf } from '../lib/platforms.js'
import { CinemaLink } from '../components/CinemaLink.jsx'
import { topGenres, favoriteSeeds } from '../lib/taste.js'
import { epLabel } from '../lib/progress.js'
import { today } from '../lib/db.js'

const MIN_VOTES = { movie: 1000, tv: 300 }

// Deux pages de résultats, sans doublons
async function twoPages(load) {
  const pages = await Promise.all([load(1), load(2).catch(() => null)])
  const seen = new Set()
  return pages.flatMap((p) => p?.results || []).filter((r) => (seen.has(r.id) ? false : seen.add(r.id)))
}

// GT-25 : Découvrir — films, séries et ciné
export function Discover() {
  const [type, setType] = useState(() => sessionStorage.getItem('disc-type') || 'movie')
  const pick = (t) => {
    setType(t)
    sessionStorage.setItem('disc-type', t)
  }
  return (
    <>
      <Header title="Découvrir" />
      <div className="segments">
        <button className={type === 'movie' ? 'active' : ''} onClick={() => pick('movie')}>
          Films
        </button>
        <button className={type === 'tv' ? 'active' : ''} onClick={() => pick('tv')}>
          Séries
        </button>
        <button className={type === 'cine' ? 'active' : ''} onClick={() => pick('cine')}>
          Ciné
        </button>
      </div>
      {type === 'cine' ? <CinemaTab /> : <DiscoverTitles key={type} type={type} />}
    </>
  )
}

// « Ce soir ? », recommandations et exploration, pour les films ou les séries
function DiscoverTitles({ type }) {
  const library = useLibrary()
  const platforms = usePlatforms()
  const nowPlaying = useNowPlaying()
  const myIds = useMyPlatformIds() // plateformes cochées + leurs variantes (chaînes Amazon, offres…)
  const [allPlatforms, setAllPlatforms] = useState(false)
  const [browse, setBrowse] = useState('tendances')

  const mine = platforms?.length && !allPlatforms ? myIds || platforms : []
  const libKeys = useMemo(() => new Map((library || []).map((t) => [t.key, t])), [library])
  const genresLiked = library ? topGenres(library, type, 3) : []
  const seeds = library ? favoriteSeeds(library.filter((t) => t.type === type), 2) : []
  const continueWith = (library || []).filter((t) => t.type === 'tv' && t.status === 'en_cours').sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''))[0]

  // Ce soir ? : populaires sur ses plateformes, dans ses genres préférés, pas encore vus
  const tonight = useAsync(async () => {
    if (!library || !genresLiked.length) return []
    return twoPages((page) => tmdb.discover(type, { providers: mine, genres: genresLiked, page }))
  }, [type, mine.join('|'), genresLiked.join(','), !!library])

  // Parce que tu as aimé…
  const because = useAsync(async () => {
    const out = []
    for (const s of seeds) {
      const r = await tmdb.recommendations(s.type, s.tmdbId).catch(() => null)
      out.push({ seed: s, results: r?.results || [] })
    }
    return out
  }, [seeds.map((s) => s.key).join(',')])

  const genres = useAsync(() => tmdb.genres(type), [type])

  const explore = useAsync(() => {
    if (browse === 'tendances') {
      return mine.length ? twoPages((page) => tmdb.discover(type, { providers: mine, page })) : twoPages(() => tmdb.trending(type))
    }
    if (browse === 'mieux') {
      return twoPages((page) => tmdb.discover(type, { providers: mine, sort: 'vote_average.desc', minVotes: MIN_VOTES[type], page }))
    }
    return twoPages((page) => tmdb.discover(type, { providers: mine, genres: [browse], page }))
  }, [type, browse, mine.join('|')])

  const notSeen = (list, t = type) => (list || []).filter((r) => !libKeys.get(`${t}-${r.id}`)?.views.length)
  // « Ce soir » : uniquement ce qui est déjà sorti
  const released = (r) => (r.release_date || r.first_air_date || '9999') <= today()
  const withType = (list, t) => (list || []).map((r) => ({ ...r, media_type: t }))

  // Candidats de chaque section, puis vérification de leur disponibilité en France
  const tonightCandidates = withType(notSeen(tonight.data).filter(released).slice(0, 24), type)
  const becauseCandidates = (because.data || []).map((b) => ({ seed: b.seed, list: withType(notSeen(b.results, b.seed.type).slice(0, 20), b.seed.type) }))
  const exploreCandidates = withType(explore.data, type)
  const availability = useAvailability([...tonightCandidates, ...becauseCandidates.flatMap((b) => b.list), ...exploreCandidates])
  const avail = availability.data

  // Statut de visionnage d'un titre ; les titres introuvables en France ne sont pas proposés
  const whereOf = (r) => {
    const w = avail?.get(`${r.media_type}-${r.id}`)
    return w === 'inconnu' ? null : w
  }
  const statusOf = (r) =>
    watchStatus({
      releaseDate: r.release_date || r.first_air_date,
      where: whereOf(r),
      inCinema: r.media_type === 'movie' && !!nowPlaying?.has(r.id),
      today: today()
    })
  // Pas encore vérifié : masqué le temps de la vérification ; vérification impossible (hors ligne) : gardé
  // « Sur mes plateformes uniquement » : on vérifie titre par titre qu'il est bien en streaming
  // sur une plateforme cochée (le filtre de recherche TMDB n'est pas toujours à jour)
  const onlyMine = mine.length > 0
  const onMyPlatforms = (r) => streamingOf(whereOf(r), myIds || platforms || []).some((p) => p.mine)
  const watchable = (list) =>
    list.filter((r) => {
      const w = avail?.get(`${r.media_type}-${r.id}`)
      if (w === undefined) return false
      if (w === 'inconnu') return true
      return onlyMine ? onMyPlatforms(r) : statusOf(r) !== 'none'
    })
  const tonightList = watchable(tonightCandidates).slice(0, 10)
  const becauseRows = becauseCandidates.map((b) => ({ ...b, list: watchable(b.list).slice(0, 12) })).filter((b) => b.list.length)
  const exploreList = watchable(exploreCandidates)
  const checking = availability.loading

  const card = (r) => {
    const t = r.media_type
    const inLib = libKeys.get(`${t}-${r.id}`)
    return (
      <PosterCard
        key={`${t}-${r.id}`}
        title={resultName(r)}
        subtitle={resultYear(r)}
        path={r.poster_path}
        badge={inLib?.views.length ? 'Vu' : null}
        overlay={<PosterOverlay status={statusOf(r)} releaseDate={r.release_date || r.first_air_date} where={whereOf(r)} myIds={myIds || []} />}
        onClick={() => go(`titre/${t}/${r.id}`)}
      />
    )
  }

  return (
    <>
      {platforms?.length > 0 ? (
        <label className="toggle-row slim">
          <span>
            Sur mes plateformes uniquement
            <span className="muted small block">{allPlatforms ? 'Tout le catalogue est affiché' : `${platforms.length} plateforme(s) cochée(s)`}</span>
          </span>
          <input type="checkbox" className="switch" checked={!allPlatforms} onChange={(e) => setAllPlatforms(!e.target.checked)} />
        </label>
      ) : (
        <button className="hint" onClick={() => go('reglages')}>
          Coche tes plateformes dans les réglages pour des suggestions que tu peux regarder.
        </button>
      )}

      <section className="section">
        <h2 className="section-title">Ce soir ?</h2>
        {type === 'tv' && continueWith && (
          <button className="row continue" onClick={() => go(`titre/tv/${continueWith.tmdbId}`)}>
            <span className="row-main">
              <span className="muted small">Continuer</span>
              <span className="strong">
                {continueWith.name} · {epLabel(continueWith.progress.next)}
              </span>
            </span>
          </button>
        )}
        {!genresLiked.length ? (
          <p className="muted small">Ajoute quelques {type === 'movie' ? 'films' : 'séries'} vus pour recevoir des suggestions.</p>
        ) : (tonight.loading && !tonight.data) || checking ? (
          <p className="muted small">Recherche de suggestions…</p>
        ) : tonightList.length === 0 ? (
          <p className="muted small">Pas de suggestion trouvée. Essaie d'afficher tout le catalogue.</p>
        ) : (
          <div className="hscroll wide">{tonightList.map(card)}</div>
        )}
      </section>

      {becauseRows.map((b) => (
        <section key={b.seed.key} className="section">
          <h2 className="section-title small-title">Parce que tu as aimé « {b.seed.name} »</h2>
          <div className="hscroll">{b.list.map(card)}</div>
        </section>
      ))}

      <section className="section">
        <h2 className="section-title">Explorer</h2>
        <div className="filters flush">
          <button className={`chip ${browse === 'tendances' ? 'active' : ''}`} onClick={() => setBrowse('tendances')}>
            Tendances
          </button>
          <button className={`chip ${browse === 'mieux' ? 'active' : ''}`} onClick={() => setBrowse('mieux')}>
            Mieux notés
          </button>
          {(genres.data?.genres || []).map((g) => (
            <button key={g.id} className={`chip ${browse === g.id ? 'active' : ''}`} onClick={() => setBrowse(g.id)}>
              {g.name}
            </button>
          ))}
        </div>
      </section>
      {explore.error && <p className="error">{explore.error.message}</p>}
      {(explore.loading || checking) && <p className="muted center">Chargement…</p>}
      {explore.data && !checking && exploreList.length === 0 && <Empty title="Aucun résultat">Essaie d'afficher tout le catalogue.</Empty>}
      <div className="grid">{exploreList.map(card)}</div>
    </>
  )
}

// Encart Ciné : films à l'affiche en France (dans ses genres d'abord) et prochaines sorties en salles
function CinemaTab() {
  const library = useLibrary()
  const libKeys = useMemo(() => new Map((library || []).map((t) => [t.key, t])), [library])
  const genresLiked = library ? topGenres(library, 'movie', 3) : []
  const now = today()

  const playing = useAsync(async () => {
    const pages = await Promise.all([1, 2, 3].map((p) => tmdb.nowPlaying(p).catch(() => null)))
    const seen = new Set()
    return pages
      .flatMap((p) => p?.results || [])
      .filter((m) => (seen.has(m.id) ? false : seen.add(m.id)))
      .sort((a, b) => (b.popularity || 0) - (a.popularity || 0))
  }, [])

  const upcoming = useAsync(async () => {
    const pages = await Promise.all([1, 2, 3].map((p) => tmdb.upcomingMovies(p).catch(() => null)))
    const seen = new Set()
    return pages
      .flatMap((p) => p?.results || [])
      .filter((m) => m.release_date > now && (seen.has(m.id) ? false : seen.add(m.id)))
      .sort((a, b) => a.release_date.localeCompare(b.release_date))
  }, [now])

  const all = playing.data || []
  const forYou = genresLiked.length ? all.filter((m) => (m.genre_ids || []).some((g) => genresLiked.includes(g)) && !libKeys.get(`movie-${m.id}`)?.views.length).slice(0, 12) : []

  const card = (m, status) => (
    <PosterCard
      key={m.id}
      title={m.title}
      subtitle={status === 'soon' ? null : resultYear(m)}
      path={m.poster_path}
      badge={libKeys.get(`movie-${m.id}`)?.views.length ? 'Vu' : null}
      overlay={<PosterOverlay status={status} releaseDate={m.release_date} />}
      onClick={() => go(`titre/movie/${m.id}`)}
    />
  )

  return (
    <>
      <div className="pad">
        <CinemaLink className="btn-primary wide" />
      </div>
      {forYou.length > 0 && (
        <section className="section">
          <h2 className="section-title">À l'affiche, pour toi</h2>
          <div className="hscroll wide">{forYou.map((m) => card(m, 'cinema'))}</div>
        </section>
      )}

      {(upcoming.data || []).length > 0 && (
        <section className="section">
          <h2 className="section-title">Prochainement en salles</h2>
          <div className="hscroll">{upcoming.data.slice(0, 20).map((m) => card(m, 'soon'))}</div>
        </section>
      )}

      <section className="section">
        <h2 className="section-title">Tous les films à l'affiche</h2>
        {playing.loading && !playing.data && <p className="muted small">Chargement…</p>}
        {playing.data && all.length === 0 && <p className="muted small">Aucun film à l'affiche trouvé.</p>}
      </section>
      <div className="grid">{all.map((m) => card(m, 'cinema'))}</div>
    </>
  )
}

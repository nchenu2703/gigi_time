import { useMemo, useState } from 'react'
import { Header, Empty } from '../components/Header.jsx'
import { PosterCard } from '../components/Poster.jsx'
import { useLibrary, useAsync, usePlatforms, go } from '../lib/hooks.js'
import { tmdb, resultName, resultYear } from '../lib/tmdb.js'
import { useMyPlatformIds, PosterProviders, useNowPlaying, CinemaBadge } from '../components/Providers.jsx'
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

// GT-25 : « Ce soir ? » et exploration
export function Discover() {
  const library = useLibrary()
  const platforms = usePlatforms()
  const nowPlaying = useNowPlaying()
  const myIds = useMyPlatformIds() // plateformes cochées + leurs variantes (chaînes Amazon, offres…)
  const [type, setType] = useState(() => sessionStorage.getItem('disc-type') || 'movie')
  const [allPlatforms, setAllPlatforms] = useState(false)
  const [browse, setBrowse] = useState('tendances')

  const pickType = (t) => {
    setType(t)
    setBrowse('tendances')
    sessionStorage.setItem('disc-type', t)
  }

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

  const notSeen = (list) => (list || []).filter((r) => !libKeys.get(`${type}-${r.id}`)?.views.length)
  // « Ce soir » : uniquement ce qui est déjà sorti
  const released = (r) => (r.release_date || r.first_air_date || '9999') <= today()
  const tonightList = notSeen(tonight.data).filter(released).slice(0, 10)

  const card = (r, t = type) => {
    const inLib = libKeys.get(`${t}-${r.id}`)
    return (
      <PosterCard
        key={`${t}-${r.id}`}
        title={resultName(r)}
        subtitle={resultYear(r)}
        path={r.poster_path}
        badge={inLib?.views.length ? 'Vu' : null}
        overlay={
          <>
            {t === 'movie' && <CinemaBadge releaseDate={r.release_date} nowPlaying={nowPlaying?.has(r.id)} today={today()} />}
            <PosterProviders type={t} id={r.id} myIds={myIds || []} />
          </>
        }
        onClick={() => go(`titre/${t}/${r.id}`)}
      />
    )
  }

  return (
    <>
      <Header title="Découvrir" />
      <div className="segments">
        <button className={type === 'movie' ? 'active' : ''} onClick={() => pickType('movie')}>
          Films
        </button>
        <button className={type === 'tv' ? 'active' : ''} onClick={() => pickType('tv')}>
          Séries
        </button>
      </div>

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
        ) : tonight.loading && !tonight.data ? (
          <p className="muted small">Recherche de suggestions…</p>
        ) : tonightList.length === 0 ? (
          <p className="muted small">Pas de suggestion trouvée. Essaie d'afficher tout le catalogue.</p>
        ) : (
          <div className="hscroll wide">{tonightList.map((r) => card(r))}</div>
        )}
      </section>

      {(because.data || [])
        .filter((b) => notSeen(b.results).length)
        .map((b) => (
          <section key={b.seed.key} className="section">
            <h2 className="section-title small-title">Parce que tu as aimé « {b.seed.name} »</h2>
            <div className="hscroll">{notSeen(b.results).slice(0, 12).map((r) => card(r, b.seed.type))}</div>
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
      {explore.data && explore.data.length === 0 && <Empty title="Aucun résultat">Essaie d'afficher tout le catalogue.</Empty>}
      <div className="grid">{(explore.data || []).map((r) => card(r))}</div>
    </>
  )
}

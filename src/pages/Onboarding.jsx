import { useEffect, useMemo, useState } from 'react'
import { Poster } from '../components/Poster.jsx'
import { IconCheck, IconSearch } from '../components/Icons.jsx'
import { tmdb, searchTitles, resultName, resultYear } from '../lib/tmdb.js'
import { setSetting, titleKey, getSetting } from '../lib/db.js'
import { quickWatched } from '../lib/actions.js'
import { go, usePlatforms } from '../lib/hooks.js'
import { PlatformPicker } from '../components/Providers.jsx'
import { Snow } from '../components/Snow.jsx'
import { FROM_NAME, CHRISTMAS_TITLE, CHRISTMAS_MESSAGE, isGiftLink } from '../config.js'

// Premier lancement : message de Noël (GT-29), plateformes (GT-21) puis démarrage rapide (GT-18).
export function Onboarding() {
  const [step, setStep] = useState('welcome')
  useEffect(() => {
    getSetting('onboardingDone').then((done) => done && setStep('pick'))
  }, [])
  if (step === 'welcome') return <Welcome onNext={() => setStep('platforms')} />
  if (step === 'platforms') return <Platforms onNext={() => setStep('pick')} />
  return <QuickStart />
}

// GT-21 : choix des plateformes au premier lancement
function Platforms({ onNext }) {
  const platforms = usePlatforms() || []
  return (
    <div className="quickstart">
      <header className="header">
        <h1>Tes plateformes</h1>
        <button className="btn btn-small btn-ghost" onClick={onNext}>
          Passer
        </button>
      </header>
      <p className="muted small pad">Coche tes abonnements : les suggestions seront choisies dedans. Tu pourras changer ça dans les réglages.</p>
      <div className="pad">
        <PlatformPicker selected={platforms} />
      </div>
      <div className="quickstart-bar">
        <button className="btn btn-primary" onClick={onNext}>
          {platforms.length ? `Continuer (${platforms.length})` : 'Continuer'}
        </button>
      </div>
    </div>
  )
}

export function Welcome({ onNext }) {
  // Lien normal : simple écran de bienvenue
  if (!isGiftLink()) {
    return (
      <div className="welcome">
        <img src="./icon-192.png" alt="" className="welcome-icon" />
        <h1>Bienvenue sur Gigi time</h1>
        <p className="muted">Tes films et tes séries, épisode par épisode. Commence par cocher ce que tu as déjà vu.</p>
        <button className="btn btn-primary" onClick={onNext}>
          C'est parti
        </button>
      </div>
    )
  }
  // Lien cadeau : message de Noël de Nicolas
  const paragraphs = CHRISTMAS_MESSAGE.split(/\n\s*\n/).filter((p) => p.trim())
  return (
    <div className="welcome christmas">
      <Snow />
      <img src="./icon-192.png" alt="" className="welcome-icon" />
      <h1>{CHRISTMAS_TITLE}</h1>
      {paragraphs.length > 0 && (
        <div className="letter">
          {paragraphs.map((p, i) => (
            <p key={i}>{p.trim()}</p>
          ))}
          <p className="signature">{FROM_NAME}</p>
        </div>
      )}
      <button
        className="btn btn-primary"
        onClick={async () => {
          await setSetting('giftSeen', true)
          onNext()
        }}
      >
        Découvrir Gigi time
      </button>
    </div>
  )
}

function QuickStart() {
  const [kind, setKind] = useState('tv')
  const [pool, setPool] = useState({ tv: [], movie: [] })
  const [query, setQuery] = useState('')
  const [found, setFound] = useState(null)
  const [selected, setSelected] = useState(new Map())
  const [saving, setSaving] = useState(null)
  const [error, setError] = useState(null)

  // Titres populaires et tendances, sans doublons
  useEffect(() => {
    Promise.all([tmdb.trending(), tmdb.popularTv(), tmdb.popularMovies()])
      .then(([trend, tv, movies]) => {
        const seen = new Set()
        const add = (list, r, type) => {
          const k = titleKey(type, r.id)
          if (!seen.has(k)) {
            seen.add(k)
            list.push({ ...r, media_type: type })
          }
        }
        const out = { tv: [], movie: [] }
        for (const r of trend?.results || []) if (r.media_type === 'tv' || r.media_type === 'movie') add(out[r.media_type], r, r.media_type)
        for (const r of tv?.results || []) add(out.tv, r, 'tv')
        for (const r of movies?.results || []) add(out.movie, r, 'movie')
        setPool(out)
      })
      .catch((err) => setError(err.message))
  }, [])

  useEffect(() => {
    const q = query.trim()
    if (q.length < 2) return setFound(null)
    let alive = true // ignore les réponses d'une recherche déjà remplacée
    const t = setTimeout(() => {
      searchTitles(q, kind)
        .then((r) => alive && setFound(r))
        .catch((err) => alive && setError(err.message))
    }, 350)
    return () => {
      alive = false
      clearTimeout(t)
    }
  }, [query, kind])

  const items = useMemo(() => found ?? pool[kind], [found, pool, kind])

  function toggle(r) {
    const k = titleKey(r.media_type, r.id)
    setSelected((s) => {
      const n = new Map(s)
      n.has(k) ? n.delete(k) : n.set(k, r)
      return n
    })
  }

  async function finish() {
    const list = [...selected.values()]
    for (let i = 0; i < list.length; i++) {
      setSaving({ done: i, total: list.length })
      try {
        await quickWatched(list[i].media_type, list[i].id, null)
      } catch {
        /* titre ignoré en cas d'erreur réseau */
      }
    }
    await setSetting('onboardingDone', true)
    go('accueil')
  }

  async function skip() {
    await setSetting('onboardingDone', true)
    go('accueil')
  }

  if (saving) {
    return (
      <div className="welcome">
        <h1>Ajout en cours…</h1>
        <p className="muted">
          {saving.done + 1} / {saving.total}
        </p>
        <span className="bar wide">
          <span style={{ width: `${((saving.done + 1) / saving.total) * 100}%` }} />
        </span>
      </div>
    )
  }

  return (
    <div className="quickstart">
      <header className="header">
        <h1>Déjà vu ?</h1>
        <button className="btn btn-small btn-ghost" onClick={skip}>
          Passer
        </button>
      </header>
      <p className="muted small pad">Touche tout ce que tu as déjà vu en entier. Tu pourras préciser les épisodes plus tard.</p>
      <div className="segments">
        <button className={kind === 'tv' ? 'active' : ''} onClick={() => setKind('tv')}>
          Séries
        </button>
        <button className={kind === 'movie' ? 'active' : ''} onClick={() => setKind('movie')}>
          Films
        </button>
      </div>
      <label className="search-field">
        <IconSearch size={18} />
        <input type="search" placeholder={kind === 'tv' ? 'Chercher une série' : 'Chercher un film'} value={query} onChange={(e) => setQuery(e.target.value)} />
      </label>
      {error && <p className="error">{error}</p>}
      <div className="grid">
        {items.map((r) => {
          const on = selected.has(titleKey(r.media_type, r.id))
          return (
            <button key={r.id} className={`poster-card pickable ${on ? 'on' : ''}`} onClick={() => toggle(r)}>
              <Poster path={r.poster_path} name={resultName(r)}>
                {on && (
                  <span className="pick-check">
                    <IconCheck size={28} />
                  </span>
                )}
              </Poster>
              <span className="poster-title">{resultName(r)}</span>
              <span className="poster-sub">{resultYear(r)}</span>
            </button>
          )
        })}
      </div>
      <div className="quickstart-bar">
        <button className="btn btn-primary" disabled={!selected.size} onClick={finish}>
          Valider {selected.size > 0 && `(${selected.size})`}
        </button>
      </div>
    </div>
  )
}

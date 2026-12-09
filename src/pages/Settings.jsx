import { useRef, useState } from 'react'
import { Header } from '../components/Header.jsx'
import { useSetting, go } from '../lib/hooks.js'
import { setSetting, db } from '../lib/db.js'
import { tmdb } from '../lib/tmdb.js'
import { exportData, importData } from '../lib/backup.js'
import { PlatformPicker } from '../components/Providers.jsx'
import { InstallGuide } from '../components/InstallGuide.jsx'
import { DEFAULT_CINEMA, useMyCinema } from '../components/CinemaLink.jsx'

export function Settings() {
  const savedToken = useSetting('tmdbToken', '')
  const antiSpoiler = useSetting('antiSpoiler', true)
  const platforms = useSetting('platforms', [])
  const [token, setToken] = useState(null)
  const [msg, setMsg] = useState(null)
  const fileRef = useRef(null)
  const envToken = !!import.meta.env.VITE_TMDB_TOKEN

  async function saveToken() {
    const value = (token ?? '').trim()
    await setSetting('tmdbToken', value)
    await db.cache.clear()
    setToken(null)
    if (!value) return setMsg({ ok: true, text: envToken ? 'Jeton intégré à l’appli utilisé.' : 'Mode démo activé.' })
    try {
      await tmdb.trending()
      setMsg({ ok: true, text: 'Jeton TMDB valide.' })
    } catch (err) {
      setMsg({ ok: false, text: err.message })
    }
  }

  async function onImport(e) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    try {
      const r = await importData(file)
      setMsg({ ok: true, text: `Sauvegarde restaurée : ${r.titles} titres, ${r.views} visionnages.` })
    } catch (err) {
      setMsg({ ok: false, text: err.message })
    }
  }

  if (savedToken === undefined) return null
  const usingDemo = !savedToken && !envToken

  return (
    <>
      <Header back title="Réglages" right={<span />} />
      {msg && <p className={msg.ok ? 'notice' : 'error'}>{msg.text}</p>}

      <section className="section">
        <h2 className="section-title">Mes plateformes</h2>
        <p className="muted small">Coche tes abonnements : les suggestions seront filtrées dessus et les fiches indiqueront où regarder.</p>
        <PlatformPicker selected={platforms || []} />
      </section>

      <section className="section">
        <h2 className="section-title">Mon cinéma</h2>
        <p className="muted small">Le bouton « Séances » des films à l'affiche ouvre la page de ce cinéma.</p>
        <MyCinema />
      </section>

      <section className="section">
        <h2 className="section-title">Affichage</h2>
        <label className="toggle-row">
          <span>
            Anti-spoiler
            <span className="muted small block">Floute le résumé et l'image des épisodes pas encore vus</span>
          </span>
          <input type="checkbox" className="switch" checked={antiSpoiler} onChange={(e) => setSetting('antiSpoiler', e.target.checked)} />
        </label>
      </section>

      <section className="section">
        <h2 className="section-title">Installer l'appli</h2>
        <p className="muted small">Pour l'avoir sur ton écran d'accueil, comme une vraie appli.</p>
        <InstallGuide />
      </section>

      <section className="section">
        <h2 className="section-title">Sauvegarde</h2>
        <p className="muted small">Tes données restent sur ce téléphone. Exporte une sauvegarde avant de changer de téléphone ou d'effacer les données de Safari.</p>
        <div className="stack">
          <button className="btn btn-primary" onClick={() => exportData().catch((err) => setMsg({ ok: false, text: err.message }))}>
            Exporter ma sauvegarde
          </button>
          <button className="btn" onClick={() => fileRef.current?.click()}>
            Importer une sauvegarde
          </button>
          <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={onImport} />
        </div>
      </section>

      <section className="section">
        <h2 className="section-title">Ajouter mon historique</h2>
        <button className="btn" onClick={() => go('demarrage')}>
          Relancer le démarrage rapide
        </button>
      </section>

      <section className="section">
        <h2 className="section-title">TMDB</h2>
        <p className="muted small">
          {usingDemo ? 'Mode démo : aucun jeton configuré.' : savedToken ? 'Jeton personnel enregistré sur ce téléphone.' : 'Jeton intégré à l’appli.'}
        </p>
        <input className="input" type="password" autoComplete="off" placeholder="Jeton d'accès en lecture TMDB" value={token ?? savedToken} onChange={(e) => setToken(e.target.value)} />
        <button className="btn" disabled={token === null} onClick={saveToken}>
          Enregistrer le jeton
        </button>
      </section>

      <section className="section about">
        <span className="tmdb-mark">TMDB</span>
        <p className="muted small">
          Données films et séries fournies par TMDB. This product uses the TMDB API but is not endorsed or certified by TMDB.
        </p>
        <p className="muted small">Gigi time · version {__APP_VERSION__}</p>
      </section>
    </>
  )
}

// Nom et lien du cinéma habituel (par défaut : Pathé Valence)
function MyCinema() {
  const cinema = useMyCinema()
  const [draft, setDraft] = useState(null)
  const value = draft || cinema
  const changed = draft && (draft.name !== cinema.name || draft.url !== cinema.url)
  const valid = value.name.trim() && /^https?:\/\//.test(value.url.trim())
  return (
    <div className="stack tight">
      <input className="input" placeholder="Nom du cinéma" value={value.name} onChange={(e) => setDraft({ ...value, name: e.target.value })} />
      <input className="input" type="url" placeholder="Lien de la page des séances" value={value.url} onChange={(e) => setDraft({ ...value, url: e.target.value })} />
      <div className="tuto-buttons">
        <button
          className="btn btn-primary"
          disabled={!changed || !valid}
          onClick={async () => {
            await setSetting('myCinema', { name: value.name.trim(), url: value.url.trim() })
            setDraft(null)
          }}
        >
          Enregistrer
        </button>
        <button
          className="btn btn-ghost"
          onClick={async () => {
            await setSetting('myCinema', DEFAULT_CINEMA)
            setDraft(null)
          }}
        >
          Pathé Valence
        </button>
      </div>
    </div>
  )
}

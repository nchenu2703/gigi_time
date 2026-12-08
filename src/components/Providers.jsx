import { useMemo, useState } from 'react'
import { img, tmdb } from '../lib/tmdb.js'
import { useAsync, usePlatforms } from '../lib/hooks.js'
import { setSetting } from '../lib/db.js'
import { norm, expandPlatforms, streamingOf, MAIN_IDS } from '../lib/platforms.js'
import { IconCheck, IconClapper } from './Icons.jsx'

// Logo d'une plateforme (repli : initiales)
export function ProviderLogo({ p, size = 40, dim = false }) {
  const initials = p.provider_name
    .split(/\s+/)
    .map((w) => w[0])
    .join('')
    .slice(0, 3)
  return (
    <span className={`provider-logo ${dim ? 'dim' : ''}`} style={{ width: size, height: size }} title={p.provider_name}>
      {p.logo_path ? <img src={img(p.logo_path, 'w92')} alt={p.provider_name} loading="lazy" /> : <span>{initials}</span>}
    </span>
  )
}

// Plateformes de France, films et séries réunis, dans l'ordre de popularité de TMDB
export function useFrProviders() {
  return useAsync(async () => {
    const [m, t] = await Promise.all([tmdb.providers('movie'), tmdb.providers('tv')])
    const map = new Map()
    for (const p of [...(m?.results || []), ...(t?.results || [])]) {
      const prio = p.display_priorities?.FR ?? p.display_priority ?? 999
      const cur = map.get(p.provider_id)
      if (!cur || prio < cur.prio) map.set(p.provider_id, { ...p, prio })
    }
    return [...map.values()].sort((a, b) => a.prio - b.prio)
  }, [])
}

// Plateformes cochées, variantes comprises (pour filtrer les suggestions et « Où regarder »)
export function useMyPlatformIds() {
  const selected = usePlatforms()
  const { data: providers } = useFrProviders()
  return useMemo(() => (selected ? expandPlatforms(selected, providers || []) : undefined), [selected, providers])
}

// GT-21 : choix des plateformes (réglages et premier lancement)
export function PlatformPicker({ selected = [] }) {
  const { data: providers, error } = useFrProviders()
  const [query, setQuery] = useState('')

  const { main, others } = useMemo(() => {
    if (!providers) return { main: [], others: [] }
    const byId = new Map(providers.map((p) => [p.provider_id, p]))
    const main = MAIN_IDS.map((id) => byId.get(id)).filter(Boolean)
    // Les autres plateformes déjà cochées restent visibles
    main.push(...providers.filter((p) => selected.includes(p.provider_id) && !MAIN_IDS.includes(p.provider_id)))
    const q = norm(query.trim())
    const others = q ? providers.filter((p) => !main.includes(p) && norm(p.provider_name).includes(q)).slice(0, 24) : []
    return { main, others }
  }, [providers, selected, query])

  const toggle = (id) => setSetting('platforms', selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id])

  if (error) return <p className="error">Liste des plateformes indisponible.</p>
  if (!providers) return <p className="muted small">Chargement…</p>
  const tile = (p) => {
    const on = selected.includes(p.provider_id)
    return (
      <button key={p.provider_id} className={`platform ${on ? 'on' : ''}`} onClick={() => toggle(p.provider_id)} aria-pressed={on}>
        <ProviderLogo p={p} size={52} />
        {on && (
          <span className="platform-check">
            <IconCheck size={14} />
          </span>
        )}
        <span className="platform-name">{p.provider_name}</span>
      </button>
    )
  }
  return (
    <div className="platform-picker">
      <div className="platforms">{main.map(tile)}</div>
      <input className="input" type="search" placeholder="Autre plateforme (ex. TF1+, OCS, France TV…)" value={query} onChange={(e) => setQuery(e.target.value)} />
      {query.trim().length > 0 && (others.length ? <div className="platforms">{others.map(tile)}</div> : <p className="muted small">Aucune plateforme trouvée.</p>)}
    </div>
  )
}

// GT-21 : « Où regarder » sur la fiche d'un titre
export function WhereToWatch({ data, platforms = [] }) {
  const fr = data?.results?.FR
  if (!fr) return <p className="muted small">Pas disponible en streaming en France pour l'instant.</p>
  const subs = dedupe([...(fr.flatrate || []), ...(fr.free || []), ...(fr.ads || [])])
  const paid = dedupe([...(fr.rent || []), ...(fr.buy || [])]).filter((p) => !subs.some((s) => s.provider_id === p.provider_id))
  const mine = subs.filter((p) => platforms.includes(p.provider_id))
  return (
    <div className="where">
      {mine.length > 0 && (
        <p className="where-mine">
          <IconCheck size={16} /> Inclus dans ton abonnement : {mine.map((p) => p.provider_name).join(', ')}
        </p>
      )}
      {subs.length > 0 && <ProviderRow label="Streaming" list={subs} platforms={platforms} />}
      {paid.length > 0 && <ProviderRow label="Location / achat" list={paid} platforms={platforms} />}
      <p className="muted small">Données JustWatch</p>
    </div>
  )
}

function ProviderRow({ label, list, platforms }) {
  return (
    <div className="provider-row">
      <span className="muted small">{label}</span>
      <div className="provider-logos">
        {list.map((p) => (
          <ProviderLogo key={p.provider_id} p={p} size={36} dim={platforms.length > 0 && !platforms.includes(p.provider_id)} />
        ))}
      </div>
    </div>
  )
}

function dedupe(list) {
  const seen = new Set()
  return list.filter((p) => (seen.has(p.provider_id) ? false : seen.add(p.provider_id)))
}

// Films à l'affiche en France (ids TMDB), pour l'icône « Au ciné »
export function useNowPlaying() {
  const { data } = useAsync(async () => {
    const pages = await Promise.all([1, 2, 3, 4, 5].map((p) => tmdb.nowPlaying(p).catch(() => null)))
    return new Set(pages.flatMap((p) => p?.results || []).map((m) => m.id))
  }, [])
  return data
}

// Disponibilité en France d'une liste de titres : Map "type-id" -> données « où regarder », null (nulle part) ou 'inconnu'.
// Requêtes limitées à 6 en parallèle, réponses gardées en cache 24 h.
export function useAvailability(items) {
  const key = items.map((r) => `${r.media_type}-${r.id}`).join(',')
  return useAsync(async () => {
    const map = new Map()
    const queue = [...items]
    const worker = async () => {
      while (queue.length) {
        const r = queue.shift()
        try {
          map.set(`${r.media_type}-${r.id}`, (await tmdb.watchProviders(r.media_type, r.id))?.results?.FR || null)
        } catch {
          map.set(`${r.media_type}-${r.id}`, 'inconnu') // hors ligne : on garde le titre
        }
      }
    }
    await Promise.all(Array.from({ length: 6 }, worker))
    return map
  }, [key])
}

// Coin bas-gauche d'une affiche : « Au ciné », date de sortie, ou logos des plateformes de streaming
export function PosterOverlay({ status, releaseDate, where, myIds = [], max = 3 }) {
  if (status === 'cinema') {
    return (
      <span className="poster-providers">
        <span className="cinema-badge">
          <IconClapper size={13} /> Au ciné
        </span>
      </span>
    )
  }
  if (status === 'soon') {
    const d = new Date(`${releaseDate}T00:00:00`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: releaseDate.slice(0, 4) === String(new Date().getFullYear()) ? undefined : 'numeric' })
    return (
      <span className="poster-providers">
        <span className="cinema-badge soon">
          <IconClapper size={13} /> {d}
        </span>
      </span>
    )
  }
  const items = streamingOf(where, myIds)
  if (!items.length) return null
  return (
    <span className="poster-providers">
      {items.slice(0, max).map((p) => (
        <span key={p.provider_id} className={`poster-provider ${p.mine ? 'mine' : ''}`}>
          <ProviderLogo p={p} size={22} />
        </span>
      ))}
      {items.length > max && <span className="poster-provider more">+{items.length - max}</span>}
    </span>
  )
}

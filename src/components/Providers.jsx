import { useMemo } from 'react'
import { img, tmdb } from '../lib/tmdb.js'
import { useAsync } from '../lib/hooks.js'
import { setSetting } from '../lib/db.js'
import { IconCheck } from './Icons.jsx'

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

// GT-21 : choix des plateformes (réglages et premier lancement)
export function PlatformPicker({ selected = [], limit = 36 }) {
  const { data: providers, error } = useFrProviders()
  const list = useMemo(() => {
    if (!providers) return []
    // Les plateformes déjà cochées restent visibles même hors des premières
    const top = providers.slice(0, limit)
    const extra = providers.filter((p) => selected.includes(p.provider_id) && !top.includes(p))
    return [...top, ...extra]
  }, [providers, selected, limit])

  const toggle = (id) => setSetting('platforms', selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id])

  if (error) return <p className="error">Liste des plateformes indisponible.</p>
  if (!providers) return <p className="muted small">Chargement…</p>
  return (
    <div className="platforms">
      {list.map((p) => {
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
      })}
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

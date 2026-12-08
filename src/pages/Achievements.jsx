import { useMemo, useState } from 'react'
import { Header } from '../components/Header.jsx'
import { useLibrary, useSagas } from '../lib/hooks.js'
import { computeStats, yearsWithViews } from '../lib/stats.js'
import { evaluateAchievements, rankCount, rankTotal, TIERS } from '../lib/achievements.js'

// GT-28 : succès à rangs, depuis toujours ou par année
export function Achievements() {
  const library = useLibrary()
  const { data: sagas } = useSagas(library)
  const thisYear = new Date().getFullYear()
  const [period, setPeriod] = useState('tout')
  const year = period === 'tout' ? null : Number(period)

  const years = useMemo(() => [...new Set([thisYear, ...(library ? yearsWithViews(library) : [])])].sort((a, b) => b - a), [library, thisYear])
  const list = useMemo(() => (library ? evaluateAchievements({ stats: computeStats(library, year), library, sagas, year }) : []), [library, sagas, year])
  const sorted = [...list].sort((a, b) => b.level - a.level || b.progress - a.progress)

  return (
    <>
      <Header back title="Succès" right={<span />} />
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
      <p className="muted pad">
        {rankCount(list)} / {rankTotal(list)} rangs {year ? `obtenus en ${year}` : 'obtenus'} · Bronze, Argent, Or, Platine
      </p>
      <div className="badges">
        {sorted.map((a) => (
          <div key={a.id} className={`badge ${a.level ? 'on' : ''}`} style={a.tier ? { '--tier': a.tier.color } : undefined}>
            <div className="badge-top">
              <span className="badge-icon" aria-hidden="true">
                {a.icon}
              </span>
              {a.tier && <span className="tier-chip">{a.tier.name}</span>}
            </div>
            <span className="strong small">{a.name}</span>
            <div className="medals" aria-label={`${a.level} rang(s) sur 4`}>
              {TIERS.map((t, i) => (
                <span key={t.id} className={`medal ${i < a.level ? 'got' : ''}`} style={{ '--c': t.color }} title={`${t.name} : ${a.label(a.goals[i])}`} />
              ))}
            </div>
            {a.nextGoal !== null ? (
              <>
                <span className="muted small">
                  {TIERS[a.level].name} : {a.label(a.nextGoal)}
                </span>
                <span className="bar">
                  <span style={{ width: `${a.progress * 100}%` }} />
                </span>
                <span className="muted small">
                  {Math.min(a.current, a.nextGoal)} / {a.nextGoal}
                </span>
              </>
            ) : (
              <span className="muted small">Rang maximal atteint ({a.label(a.current)})</span>
            )}
          </div>
        ))}
      </div>
    </>
  )
}

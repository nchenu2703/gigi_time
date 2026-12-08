import { useMemo } from 'react'
import { Header } from '../components/Header.jsx'
import { useLibrary, useSagas } from '../lib/hooks.js'
import { computeStats } from '../lib/stats.js'
import { evaluateAchievements } from '../lib/achievements.js'

// GT-28 : liste des succès, débloqués et à débloquer
export function Achievements() {
  const library = useLibrary()
  const { data: sagas } = useSagas(library)
  const list = useMemo(() => (library ? evaluateAchievements({ stats: computeStats(library), library, sagas }) : []), [library, sagas])
  const unlocked = list.filter((a) => a.unlocked)
  const locked = list.filter((a) => !a.unlocked).sort((a, b) => b.progress - a.progress)

  return (
    <>
      <Header back title="Succès" right={<span />} />
      <p className="muted pad">
        {unlocked.length} / {list.length} débloqués
      </p>
      <div className="badges">
        {[...unlocked, ...locked].map((a) => (
          <div key={a.id} className={`badge ${a.unlocked ? 'on' : ''}`}>
            <span className="badge-icon" aria-hidden="true">
              {a.icon}
            </span>
            <span className="strong small">{a.name}</span>
            <span className="muted small">{a.desc}</span>
            {!a.unlocked && (
              <>
                <span className="bar">
                  <span style={{ width: `${a.progress * 100}%` }} />
                </span>
                <span className="muted small">
                  {Math.min(a.current, a.goal)} / {a.goal}
                </span>
              </>
            )}
          </div>
        ))}
      </div>
    </>
  )
}

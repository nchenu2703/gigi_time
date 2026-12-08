import { useMemo } from 'react'

// Flocons de neige décoratifs (CSS seulement, désactivés si l'utilisateur limite les animations)
export function Snow({ count = 28 }) {
  const flakes = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => ({
        left: Math.random() * 100,
        size: 3 + Math.random() * 5,
        delay: -Math.random() * 12,
        duration: 8 + Math.random() * 8,
        drift: (Math.random() - 0.5) * 60,
        key: i
      })),
    [count]
  )
  return (
    <div className="snow" aria-hidden="true">
      {flakes.map((f) => (
        <span
          key={f.key}
          style={{ left: `${f.left}%`, width: f.size, height: f.size, animationDelay: `${f.delay}s`, animationDuration: `${f.duration}s`, '--drift': `${f.drift}px` }}
        />
      ))}
    </div>
  )
}

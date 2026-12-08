import { useMemo, useState } from 'react'
import { Header, Empty } from '../components/Header.jsx'
import { Poster } from '../components/Poster.jsx'
import { IconBack, IconChevron } from '../components/Icons.jsx'
import { useLibrary, useSagas, useEvents, go } from '../lib/hooks.js'
import { monthGrid, groupByDate, MONTHS, WEEKDAYS } from '../lib/calendar.js'
import { countdown } from '../lib/format.js'
import { today } from '../lib/db.js'

// GT-24 : sorties de ses séries et sagas, en vue mois ou liste
export function Calendar() {
  const library = useLibrary()
  const { data: sagas } = useSagas(library)
  const { data: events, loading } = useEvents(library, sagas)
  const now = today()
  const [view, setView] = useState(() => sessionStorage.getItem('cal-view') || 'mois')
  const [cursor, setCursor] = useState(() => ({ y: Number(now.slice(0, 4)), m: Number(now.slice(5, 7)) - 1 }))
  const [selected, setSelected] = useState(now)

  const byDate = useMemo(() => groupByDate(events || []), [events])
  const weeks = useMemo(() => monthGrid(cursor.y, cursor.m), [cursor])

  const pick = (v) => {
    setView(v)
    sessionStorage.setItem('cal-view', v)
  }
  const move = (delta) =>
    setCursor(({ y, m }) => {
      const d = new Date(y, m + delta, 1)
      return { y: d.getFullYear(), m: d.getMonth() }
    })

  return (
    <>
      <Header title="Calendrier" />
      <div className="segments">
        <button className={view === 'mois' ? 'active' : ''} onClick={() => pick('mois')}>
          Mois
        </button>
        <button className={view === 'liste' ? 'active' : ''} onClick={() => pick('liste')}>
          Liste
        </button>
      </div>

      {!events && loading && <p className="muted center">Chargement des sorties…</p>}
      {events && events.length === 0 && (
        <Empty title="Aucune sortie prévue">Les prochains épisodes de tes séries et les films de tes sagas apparaîtront ici.</Empty>
      )}

      {events && events.length > 0 && view === 'mois' && (
        <>
          <div className="month-nav">
            <button className="icon-btn small" onClick={() => move(-1)} aria-label="Mois précédent">
              <IconBack size={18} />
            </button>
            <span className="strong">
              {MONTHS[cursor.m]} {cursor.y}
            </span>
            <button className="icon-btn small" onClick={() => move(1)} aria-label="Mois suivant">
              <IconChevron size={18} />
            </button>
          </div>
          <div className="month">
            {WEEKDAYS.map((d, i) => (
              <span key={i} className="weekday">
                {d}
              </span>
            ))}
            {weeks.flat().map((date, i) => {
              if (!date) return <span key={i} />
              const day = byDate.get(date) || []
              return (
                <button key={date} className={`day ${date === now ? 'today' : ''} ${date === selected ? 'selected' : ''} ${date < now ? 'past' : ''}`} onClick={() => setSelected(date)}>
                  <span className="day-num">{Number(date.slice(8))}</span>
                  {day.length > 0 && (
                    <span className="day-thumb">
                      <Poster path={day[0].poster} name={day[0].name} size="w92" />
                      {day.length > 1 && <span className="day-more">+{day.length - 1}</span>}
                    </span>
                  )}
                </button>
              )
            })}
          </div>
          <DayList date={selected} items={byDate.get(selected) || []} />
        </>
      )}

      {events && events.length > 0 && view === 'liste' && (
        <div className="agenda">
          {[...byDate].map(([date, items]) => (
            <DayList key={date} date={date} items={items} />
          ))}
        </div>
      )}
    </>
  )
}

function DayList({ date, items }) {
  const label = new Date(`${date}T00:00:00`).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })
  return (
    <section className="section">
      <div className="row-between">
        <h3 className="day-title">{label}</h3>
        <span className="muted small">{countdown(date)}</span>
      </div>
      {items.length === 0 ? (
        <p className="muted small">Rien ce jour-là.</p>
      ) : (
        <div className="rows">
          {items.map((e) => (
            <button key={`${e.key}-${e.s}-${e.e}`} className="row" onClick={() => go(`titre/${e.type}/${e.tmdbId}`)}>
              <Poster path={e.poster} name={e.name} size="w92" className="poster-xs" />
              <span className="row-main">
                <span className="strong">{e.name}</span>
                <span className="muted small">{e.label}</span>
              </span>
              {e.premiere && <span className="tag">{e.kind === 'episode' ? 'Nouvelle saison' : 'Film'}</span>}
            </button>
          ))}
        </div>
      )}
    </section>
  )
}

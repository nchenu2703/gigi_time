import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Header, Empty } from '../components/Header.jsx'
import { PosterCard } from '../components/Poster.jsx'
import { Sheet } from '../components/Sheet.jsx'
import { db } from '../lib/db.js'
import { renameList, deleteList } from '../lib/actions.js'
import { go } from '../lib/hooks.js'

// GT-17 : une liste perso
export function ListPage({ id }) {
  const list = useLiveQuery(() => db.lists.get(id), [id])
  const titles = useLiveQuery(async () => (list ? (await db.titles.bulkGet(list.items || [])).filter(Boolean) : []), [list])
  const [edit, setEdit] = useState(null)
  const [confirm, setConfirm] = useState(false)

  if (list === undefined) return null
  if (!list) {
    return (
      <>
        <Header back />
        <Empty title="Cette liste n'existe plus" />
      </>
    )
  }

  return (
    <>
      <Header
        back
        title={list.name}
        right={
          <button className="btn btn-small btn-ghost" onClick={() => setEdit(list.name)}>
            Modifier
          </button>
        }
      />
      {titles?.length === 0 && <Empty title="Liste vide">Ajoute des titres depuis leur fiche, avec le bouton « Listes ».</Empty>}
      <div className="grid">
        {(titles || []).map((t) => (
          <PosterCard key={t.key} title={t.name} subtitle={t.year} path={t.poster} onClick={() => go(`titre/${t.type}/${t.tmdbId}`)} />
        ))}
      </div>

      <Sheet open={edit !== null} onClose={() => setEdit(null)} title="Modifier la liste">
        <input className="input" value={edit || ''} onChange={(e) => setEdit(e.target.value)} />
        <div className="sheet-actions">
          <button
            className="btn btn-primary"
            disabled={!edit?.trim()}
            onClick={async () => {
              await renameList(id, edit)
              setEdit(null)
            }}
          >
            Renommer
          </button>
          <button
            className="btn btn-danger"
            onClick={() => {
              setEdit(null)
              setConfirm(true)
            }}
          >
            Supprimer la liste
          </button>
        </div>
      </Sheet>

      <Sheet open={confirm} onClose={() => setConfirm(false)} title="Supprimer cette liste ?">
        <p className="muted">Les titres restent dans ta bibliothèque.</p>
        <div className="sheet-actions">
          <button
            className="btn btn-danger"
            onClick={async () => {
              await deleteList(id)
              go('bibliotheque')
            }}
          >
            Supprimer
          </button>
          <button className="btn btn-ghost" onClick={() => setConfirm(false)}>
            Annuler
          </button>
        </div>
      </Sheet>
    </>
  )
}

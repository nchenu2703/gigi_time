import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Sheet } from './Sheet.jsx'
import { IconCheck, IconPlus } from './Icons.jsx'
import { db } from '../lib/db.js'
import { createList, toggleInList } from '../lib/actions.js'

// GT-17 : ajouter un titre à une ou plusieurs listes perso
export function ListsSheet({ open, onClose, titleKey, ensureInLibrary }) {
  const lists = useLiveQuery(() => db.lists.toArray(), []) || []
  const [name, setName] = useState('')

  async function toggle(id) {
    await ensureInLibrary?.()
    await toggleInList(id, titleKey)
  }

  async function create() {
    if (!name.trim()) return
    await ensureInLibrary?.()
    const id = await createList(name)
    await toggleInList(id, titleKey)
    setName('')
  }

  return (
    <Sheet open={open} onClose={onClose} title="Ajouter à une liste">
      <div className="rows">
        {lists.map((l) => {
          const inList = (l.items || []).includes(titleKey)
          return (
            <button key={l.id} className="row" onClick={() => toggle(l.id)}>
              <span className="row-main strong">{l.name}</span>
              <span className={`check-btn ${inList ? 'on' : ''}`}>{inList && <IconCheck size={16} />}</span>
            </button>
          )
        })}
      </div>
      <div className="inline-form">
        <input className="input" placeholder="Nouvelle liste" value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && create()} />
        <button className="icon-btn" onClick={create} disabled={!name.trim()} aria-label="Créer la liste">
          <IconPlus />
        </button>
      </div>
      <div className="sheet-actions">
        <button className="btn" onClick={onClose}>
          Terminé
        </button>
      </div>
    </Sheet>
  )
}

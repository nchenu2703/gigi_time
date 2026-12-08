// Export / import de toutes les données dans un fichier JSON (GT-20)
import { db } from './db.js'

const VERSION = 1

export async function exportData() {
  const [titles, views, lists, settings] = await Promise.all([
    db.titles.toArray(),
    db.views.toArray(),
    db.lists.toArray(),
    db.settings.toArray()
  ])
  const payload = {
    app: 'gigi-time',
    version: VERSION,
    exportedAt: new Date().toISOString(),
    // Le jeton TMDB n'est pas exporté
    titles,
    views,
    lists,
    settings: settings.filter((s) => s.key !== 'tmdbToken')
  }
  const blob = new Blob([JSON.stringify(payload)], { type: 'application/json' })
  const date = new Date().toISOString().slice(0, 10)
  const file = new File([blob], `gigi-time-sauvegarde-${date}.json`, { type: 'application/json' })

  // Sur iPhone, le menu de partage permet d'enregistrer dans Fichiers ou de l'envoyer
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: 'Sauvegarde Gigi time' })
      return
    } catch (err) {
      if (err.name === 'AbortError') return
    }
  }
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = file.name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

// Remplace toutes les données par celles du fichier
export async function importData(file) {
  const data = JSON.parse(await file.text())
  if (data.app !== 'gigi-time' || !Array.isArray(data.titles)) {
    throw new Error("Ce fichier n'est pas une sauvegarde Gigi time.")
  }
  await db.transaction('rw', db.titles, db.views, db.lists, db.settings, async () => {
    await Promise.all([db.titles.clear(), db.views.clear(), db.lists.clear()])
    await db.titles.bulkPut(data.titles)
    await db.views.bulkPut(data.views || [])
    await db.lists.bulkPut(data.lists || [])
    for (const s of data.settings || []) if (s.key !== 'tmdbToken') await db.settings.put(s)
  })
  return { titles: data.titles.length, views: (data.views || []).length }
}

// Succès à débloquer (GT-28). Fonctions pures, testées.
// ctx = { stats (computeStats depuis toujours), library, sagas }

const h = (minutes) => Math.floor(minutes / 60)

export const ACHIEVEMENTS = [
  { id: 'premier', icon: '🎬', name: 'Premier pas', desc: 'Marquer un premier titre comme vu', goal: 1, value: (c) => c.stats.moviesSeen + c.stats.showsWatched },
  { id: 'films10', icon: '🍿', name: 'Cinéphile', desc: 'Voir 10 films', goal: 10, value: (c) => c.stats.moviesSeen },
  { id: 'films50', icon: '🎞️', name: 'Cinéphile confirmé', desc: 'Voir 50 films', goal: 50, value: (c) => c.stats.moviesSeen },
  { id: 'films100', icon: '🏆', name: 'Cinémathèque vivante', desc: 'Voir 100 films', goal: 100, value: (c) => c.stats.moviesSeen },
  { id: 'ep100', icon: '📺', name: 'Sérivore', desc: 'Voir 100 épisodes', goal: 100, value: (c) => c.stats.episodes },
  { id: 'ep500', icon: '🛋️', name: 'Accro au canapé', desc: 'Voir 500 épisodes', goal: 500, value: (c) => c.stats.episodes },
  { id: 'ep1000', icon: '👑', name: 'Légende du binge', desc: 'Voir 1 000 épisodes', goal: 1000, value: (c) => c.stats.episodes },
  { id: 'h100', icon: '⏱️', name: '100 heures', desc: "Passer 100 heures devant l'écran", goal: 100, value: (c) => h(c.stats.totalMinutes) },
  { id: 'h500', icon: '⌛', name: '500 heures', desc: "Passer 500 heures devant l'écran", goal: 500, value: (c) => h(c.stats.totalMinutes) },
  { id: 'h1000', icon: '🌌', name: '1 000 heures', desc: "Passer 1 000 heures devant l'écran", goal: 1000, value: (c) => h(c.stats.totalMinutes) },
  { id: 'marathon', icon: '🏃', name: 'Marathonien', desc: 'Regarder 6 heures dans la même journée', goal: 6, value: (c) => h(c.stats.bestDay?.minutes || 0) },
  { id: 'saga', icon: '💍', name: 'Saga complète', desc: "Voir tous les films d'une saga", goal: 1, value: (c) => (c.sagas || []).filter((s) => s.status === 'termine').length },
  { id: 'completiste', icon: '✅', name: 'Complétiste', desc: 'Terminer 5 séries', goal: 5, value: (c) => c.stats.showsDone },
  { id: 'longue', icon: '🐢', name: 'Longue haleine', desc: 'Terminer une série de 100 épisodes ou plus', goal: 1, value: (c) => c.library.filter((t) => t.type === 'tv' && t.status === 'termine' && t.progress.aired >= 100).length },
  { id: 'fidele', icon: '🔁', name: 'Fidèle', desc: 'Revoir un même titre 3 fois', goal: 3, value: (c) => Math.max(0, ...c.library.map((t) => t.count || 0)) },
  { id: 'cine', icon: '🎟️', name: 'Habitué des salles', desc: 'Voir 10 films au ciné', goal: 10, value: (c) => c.stats.cinemaMovies },
  { id: 'explorateur', icon: '🧭', name: 'Explorateur', desc: 'Regarder 10 genres différents', goal: 10, value: (c) => c.stats.genres.length },
  { id: 'classique', icon: '📼', name: 'Classique', desc: 'Voir un film sorti avant 1980', goal: 1, value: (c) => c.library.filter((t) => t.type === 'movie' && t.views.length && t.year && Number(t.year) < 1980).length }
]

// État de chaque succès : {…, current, unlocked, progress (0 à 1)}
export function evaluateAchievements(ctx) {
  return ACHIEVEMENTS.map((a) => {
    const current = a.value(ctx)
    return { ...a, current, unlocked: current >= a.goal, progress: Math.min(1, current / a.goal) }
  })
}

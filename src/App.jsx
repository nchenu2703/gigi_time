import { useEffect } from 'react'
import { useRoute, useSetting } from './lib/hooks.js'
import { refreshStale } from './lib/actions.js'
import { TabBar, TABS } from './components/TabBar.jsx'
import { Home } from './pages/Home.jsx'
import { Calendar } from './pages/Calendar.jsx'
import { Discover } from './pages/Discover.jsx'
import { Library } from './pages/Library.jsx'
import { Stats } from './pages/Stats.jsx'
import { Settings } from './pages/Settings.jsx'
import { Search } from './pages/Search.jsx'
import { TitlePage } from './pages/TitlePage.jsx'
import { ListPage } from './pages/ListPage.jsx'
import { Onboarding } from './pages/Onboarding.jsx'
import { Achievements } from './pages/Achievements.jsx'
import { Bilan } from './pages/Bilan.jsx'
import { AchievementToast } from './components/AchievementToast.jsx'

export function App() {
  const [page, ...params] = useRoute()
  const onboardingDone = useSetting('onboardingDone', false)

  // Au lancement : mise à jour des séries suivies (nouvelles saisons, prochains épisodes)
  useEffect(() => {
    if (onboardingDone) refreshStale().catch(() => {})
  }, [onboardingDone])

  if (onboardingDone === undefined) return null // base en cours d'ouverture
  if (!onboardingDone || page === 'demarrage') return <Onboarding />
  if (page === 'bilan') return <Bilan year={Number(params[0]) || new Date().getFullYear()} />

  const screens = {
    accueil: <Home />,
    calendrier: <Calendar />,
    decouvrir: <Discover />,
    bibliotheque: <Library />,
    stats: <Stats />,
    reglages: <Settings />,
    recherche: <Search />,
    titre: <TitlePage key={params.join('/')} type={params[0]} id={Number(params[1])} />,
    liste: <ListPage key={params[0]} id={Number(params[0])} />,
    succes: <Achievements />
  }
  const tab = TABS.some((t) => t.id === page) ? page : page === 'recherche' || page === 'liste' ? 'bibliotheque' : page === 'succes' ? 'stats' : null

  return (
    <div className="app">
      <main className="main">{screens[page] ?? <Home />}</main>
      <TabBar current={tab} />
      <AchievementToast />
    </div>
  )
}

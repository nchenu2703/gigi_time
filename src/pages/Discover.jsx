import { Header } from '../components/Header.jsx'
import { go } from '../lib/hooks.js'

// GT-25 (V2) : « Ce soir ? » et exploration par genre, tendances, mieux notés
export function Discover() {
  return (
    <>
      <Header title="Découvrir" />
      <div className="soon">
        <p className="strong">Arrive dans la V2</p>
        <p className="muted">Des suggestions sur tes plateformes et l'exploration par genre. En attendant, tu peux chercher un titre ou relancer le démarrage rapide.</p>
        <div className="stack">
          <button className="btn btn-primary" onClick={() => go('recherche')}>
            Rechercher
          </button>
          <button className="btn" onClick={() => go('demarrage')}>
            Démarrage rapide
          </button>
        </div>
      </div>
    </>
  )
}

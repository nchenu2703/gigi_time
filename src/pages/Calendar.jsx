import { Header } from '../components/Header.jsx'

// GT-24 (V2) : vue mois / semaine des sorties de ses séries et sagas
export function Calendar() {
  return (
    <>
      <Header title="Calendrier" />
      <div className="soon">
        <p className="strong">Arrive dans la V2</p>
        <p className="muted">Les dates de sortie de tes séries et sagas, en vue mois ou semaine. En attendant, les prochains épisodes s'affichent sur l'accueil.</p>
      </div>
    </>
  )
}

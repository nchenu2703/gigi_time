// Personnalisation du cadeau (GT-29)

export const FRIEND_NAME = 'Gigi'
export const FROM_NAME = 'Nicolas'

// Message de Noël, affiché au premier lancement uniquement depuis le lien cadeau (…/?cadeau).
// Une ligne vide = un nouveau paragraphe.
export const CHRISTMAS_TITLE = 'Joyeux Noël mon Gigi !'
export const CHRISTMAS_MESSAGE = `TV Time n'existe plus, alors voici Gigi\u00a0time\u00a0!

J'espère qu'elle te plaira et que tu y retrouveras toutes les fonctionnalités disparues ;)`

// Appli installée depuis le lien cadeau (…/gigi_time/cadeau/) ? Elle s'ouvre avec ?cadeau ;
// on le retient sur l'appareil pour les lancements suivants.
export const isGiftLink = () => {
  const fromUrl = /[?&]cadeau\b/.test(window.location.search)
  try {
    if (fromUrl) localStorage.setItem('gigi-cadeau', '1')
    return fromUrl || localStorage.getItem('gigi-cadeau') === '1'
  } catch {
    return fromUrl
  }
}

// Ambiance de Noël (neige dans le bilan) jusqu'au 6 janvier
export const isChristmasSeason = (d = new Date()) => (d.getMonth() === 11 && d.getDate() >= 1) || (d.getMonth() === 0 && d.getDate() <= 6)

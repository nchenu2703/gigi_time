// Personnalisation du cadeau (GT-29)

export const FRIEND_NAME = 'Gigi'
export const FROM_NAME = 'Nicolas'

// Message de Noël, affiché au premier lancement uniquement depuis le lien cadeau (…/?cadeau).
// Une ligne vide = un nouveau paragraphe.
export const CHRISTMAS_TITLE = 'Joyeux Noël mon Gigi !'
export const CHRISTMAS_MESSAGE = `TV Time n'existe plus, alors voici Gigi\u00a0time\u00a0!

J'espère qu'elle te plaira et que tu y retrouveras toutes les fonctionnalités disparues ;)`

// Ouverte depuis le lien cadeau ? (l'appli installée depuis ce lien s'ouvre toujours avec ?cadeau)
export const isGiftLink = () => /[?&]cadeau\b/.test(window.location.search)

// Ambiance de Noël (neige dans le bilan) jusqu'au 6 janvier
export const isChristmasSeason = (d = new Date()) => (d.getMonth() === 11 && d.getDate() >= 1) || (d.getMonth() === 0 && d.getDate() <= 6)

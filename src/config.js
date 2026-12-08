// Personnalisation du cadeau (GT-29)

export const FRIEND_NAME = 'Gigi'
export const FROM_NAME = 'Nicolas'

// Message de Noël affiché au premier lancement.
// À remplacer par le texte de Nicolas ; une ligne vide = un nouveau paragraphe.
// Laisser vide ('') pour n'afficher que le titre « Joyeux Noël Gigi ! ».
export const CHRISTMAS_MESSAGE = `TV Time n'est plus là, alors je t'ai fabriqué ta propre appli.

Tous tes films et tes séries, épisode par épisode, avec tes stats et les prochaines sorties.

Bon visionnage !`

// Le message s'affiche au premier lancement ; l'ambiance de Noël (neige) jusqu'au 6 janvier
export const isChristmasSeason = (d = new Date()) => (d.getMonth() === 11 && d.getDate() >= 1) || (d.getMonth() === 0 && d.getDate() <= 6)

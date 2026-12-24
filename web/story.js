// Histoire, documents et indices de « THE HOUSE — 03:17 ».
export const DOCS = {
  lettre: ['La lettre', 'Entrée', [
    'Camille,',
    'La maison est toujours là. Ta chambre aussi.',
    'Rentre avant 03:17. Je t’attends.',
    'Maman']],
  photo: ['Au dos de la photo', 'Salon', [
    '14 octobre 2008.',
    'Toutes les horloges se sont arrêtées à 03:17.',
    '— Paul']],
  frigo: ['Mot sur le frigo', 'Cuisine', [
    'J’ai fermé mon bureau.',
    'Le code est la date où Élise a disparu.',
    'Jour, puis mois.',
    '— Papa']],
  calendrier: ['Calendrier', 'Cuisine', [
    'Octobre 2008.',
    'Le 14 est entouré en rouge.']],
  journal: ['Carnet de Paul', 'Bureau', [
    '2 octobre — Il y a quelque chose dans la cave.',
    '9 octobre — Elle prend nos voix. Ne lui réponds pas.',
    '12 octobre — La clé de la chambre est cachée dans le piano.',
    'Élise jouait toujours la mélodie à l’envers.']],
  partition: ['La berceuse', 'Bureau', [
    'Une note au crayon :',
    'DO — MI — SOL — MI — RÉ']],
  dessin: ['Dessin de Camille', 'Chambre', [
    'Une petite fille. Une femme dans le miroir.',
    'Au dos : « Maman dit de ne jamais ouvrir la porte quand elle appelle. »']],
  miroir: ['Dans la buée', 'Chambre', [
    'Quatre mots apparaissent :',
    'BLANCHE — ROUGE — NOIRE — BLEUE']],
  verite: ['La dernière page', 'Grenier', [
    'Camille,',
    'Cette nuit-là, elle t’a appelée avec ma voix.',
    'Tu as ouvert la porte de la cave. Tu n’avais que huit ans.',
    'Je suis descendue à ta place.',
    'La lettre n’est pas de moi. Ne lui réponds surtout pas.',
    'En bas, allume les bougies. Puis ouvre la boîte à musique.',
    'Maman']]
};

export function goal(f) {
  if (f.campaignComplete) return 'Le protocole est terminé… pour le moment.';
  if (f.facilityEntered && !f.terminalRead) return f.fuseA && f.fuseB && f.fuseC ? 'Consulter le terminal central.' : 'Réenclencher les trois relais électriques.';
  if (f.terminalRead) return 'Ouvrir la porte blindée.';
  if (f.tapeHeard) return 'Descendre dans le complexe souterrain.';
  if (f.forestClue) return 'Suivre les balises jusqu’au bâtiment abandonné.';
  if (f.houseComplete) return 'Trouver la radio au bord du chemin.';
  if (f.freed) return 'Remonter et sortir par la porte d’entrée.';
  if (f.candles) return 'Ne pas répondre à sa voix.';
  if (f.inCellar) return 'Allumer les bougies dans le bon ordre.';
  if (f.box) return 'FUIR jusqu’à la porte de la cave, au bout du couloir.';
  if (f.attic) return 'Fouiller le grenier.';
  if (f.mirror) return 'Ouvrir la trappe du grenier.';
  if (f.bedroomOpen) return 'Découvrir le secret de votre ancienne chambre.';
  if (f.bedroomKey) return 'Ouvrir votre ancienne chambre.';
  if (f.studyOpen) return 'Trouver la clé de la chambre.';
  if (f.kitchenOpen) return 'Trouver le code du bureau.';
  if (f.kitchenKey) return 'Ouvrir la cuisine.';
  if (f.letter) return 'Trouver un moyen d’avancer. Commencer par le salon.';
  return 'Lire la lettre posée dans l’entrée.';
}

export function hint(f) {
  if (f.campaignComplete) return 'Le protocole est terminé. Pour le moment.';
  if (f.facilityEntered && !f.terminalRead) return f.fuseA && f.fuseB && f.fuseC ? 'Le terminal central se trouve au fond de la salle.' : 'Cherche les trois boîtiers muraux et réenclenche chaque relais.';
  if (f.terminalRead) return 'La porte blindée est juste derrière le terminal.';
  if (f.tapeHeard) return 'La porte métallique du bâtiment mène au complexe inférieur.';
  if (f.forestClue) return 'Suis les balises le long du chemin. La porte est au bout.';
  if (f.houseComplete) return 'La radio portative se trouve près du point de départ, à côté du chemin.';
  if (f.freed) return 'La sortie est de l’autre côté du couloir.';
  if (f.candles) return 'Ne lui réponds pas. Cherche la boîte à musique.';
  if (f.inCellar) return 'Suis l’ordre écrit sur le miroir.';
  if (f.box) return 'La cave est au bout du couloir. Dépêche-toi.';
  if (f.attic) return 'Le coffre est au fond du grenier.';
  if (f.mirror) return f.crochet ? 'Essaie le crochet sur la trappe.' : 'Cherche un crochet dans la cuisine.';
  if (f.bedroomOpen) return 'Éteins ta lampe devant le miroir.';
  if (f.bedroomKey) return 'La chambre est au bout du couloir, à droite.';
  if (f.studyOpen) return 'Joue la mélodie indiquée sur la partition.';
  if (f.kitchenOpen) return 'Le code est le 14 octobre : 1410.';
  if (f.kitchenKey) return 'La cuisine est au bout du couloir, à gauche.';
  if (f.letter) return 'Regarde la photo, puis règle l’horloge sur 03:17.';
  return 'La lettre est sur le meuble près de l’entrée.';
}

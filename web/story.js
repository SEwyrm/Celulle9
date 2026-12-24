// Histoire, documents et indices de « THE HOUSE — 03:17 ».
export const DOCS = {
  lettre: ['La lettre', 'Reçue il y a trois jours', [
    'Camille,', 'La maison t’attend. J’ai gardé ta place à table. Rentre avant qu’il soit 03:17.', 'Maman',
    '(Votre mère a disparu il y a dix-huit ans. C’est pourtant bien son écriture.)']],
  photo: ['Au dos d’une photo', 'Salon', [
    '« La nuit du 14 octobre 2008, toutes les pendules de la maison se sont tues à trois heures dix-sept. »',
    '« La grande horloge n’a plus jamais indiqué la bonne heure. — Paul »']],
  frigo: ['Mot sur le réfrigérateur', 'Écriture de votre père', [
    'J’ai verrouillé mon bureau. Si je ne reviens pas, la serrure se souvient du jour où nous avons perdu Élise.',
    'Le jour, puis le mois. Le calendrier ne ment pas.', 'Et garde le crochet. La trappe de la chambre est trop haute. — Papa']],
  calendrier: ['Calendrier d’octobre 2008', 'Cuisine', [
    'Le 14 est entouré si fort que le papier est déchiré.', 'Dessous, au crayon : « 03:17. Elle n’est pas remontée. »']],
  journal: ['Carnet de Paul, horloger', 'Bureau', [
    '2 octobre — Quelque chose parle sous la cave. Cela n’a pas de voix à soi : cela emprunte les nôtres.',
    '9 octobre — Une seule règle : quand elle t’appelle, NE RÉPONDS PAS.',
    '12 octobre — La berceuse d’Élise la fait reculer. J’ai caché la clé de la chambre dans le piano.',
    'Le soir, Élise jouait toujours la partition en partant de la fin.']],
  partition: ['Berceuse pour Camille', 'Partition annotée', [
    'Cinq notes, écrites par votre père :', '♪  RÉ — MI — SOL — MI — DO']],
  dessin: ['Un dessin d’enfant', 'Votre ancienne chambre', [
    'Une petite fille, une grande dame très pâle, et un miroir.',
    '« Maman dit que les secrets se lisent quand on éteint la lumière. » — Camille, 8 ans']],
  miroir: ['Écrit dans la buée', 'Le miroir, lampe éteinte', [
    'Les bougies, dans cet ordre :', 'BLANCHE — ROUGE — NOIRE — BLEUE']],
  verite: ['Dernière page d’Élise', 'Grenier', [
    'Camille, si tu lis ceci, tu dois savoir. Cette nuit-là, elle a appelé ton nom avec ma voix. Tu as ouvert la porte de la cave.',
    'Je suis descendue à ta place. Ce n’était pas ta faute. Tu avais huit ans.',
    'La lettre que tu as reçue n’est pas de moi. Il lui faut quelqu’un qui réponde.',
    'En bas, allume les bougies. Quand elle viendra avec mon visage, ne dis rien. Ouvre la boîte à musique.']],
};

export function goal(f) {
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
  if (f.freed) return 'La porte d’entrée est au sud, à l’opposé de la porte de la cave.';
  if (f.candles) return 'Le carnet et la dernière page disent la même chose : ne répondez pas. La boîte à musique.';
  if (f.inCellar) return 'L’ordre écrit sur le miroir : blanche, rouge, noire, bleue.';
  if (f.box) return 'La porte de la cave est au bout nord du couloir. Ne la laissez pas vous toucher.';
  if (f.attic) return 'Ouvrez le coffre au fond du grenier.';
  if (f.mirror) return f.crochet ? 'Utilisez le crochet sur la trappe au plafond de la chambre.' : 'Il vous faut le crochet : il est dans la cuisine.';
  if (f.bedroomOpen) return 'Placez-vous devant le miroir et éteignez la lampe (touche F ou bouton LAMPE).';
  if (f.bedroomKey) return 'La chambre est la porte de droite, côté nord du couloir.';
  if (f.studyOpen) return 'Au piano du salon, jouez la partition à l’envers : DO, MI, SOL, MI, RÉ.';
  if (f.kitchenOpen) return 'Jour puis mois : le 14 octobre. Code 1410.';
  if (f.kitchenKey) return 'La cuisine est la porte de gauche, côté nord du couloir.';
  if (f.letter) return 'La photo sur la cheminée donne l’heure. Réglez la grande horloge du salon sur 03:17.';
  return 'La lettre est sur le petit meuble à droite, près de l’entrée.';
}

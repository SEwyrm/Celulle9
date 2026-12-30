# CELLULE9 — Container Port Duel

Duel en 1 contre 1 jouable dans le navigateur (three.js r128 + PeerJS, sans build).

- **MODE SOLO** : entraînement contre un adversaire local qui se déplace et tire. Kills et morts affichés. Pas de réseau.
- **MODE MULTI** : inviter un ami avec un lien ou un code à 6 caractères.

## Lancer

Servir le dossier en HTTP (ex. `python3 -m http.server 8000`) puis ouvrir http://localhost:8000.
Le multijoueur passe par le serveur de signalisation PeerJS (`0.peerjs.com`), qui doit être joignable.

## Armes

- **SUBMACHINE GUN** (SMG) : automatique, cadence élevée, 30 balles. Arme de départ.
- **PUMP SHOTGUN** : 8 plombs, rechargement par cartouche.
- **SNIPER RIFLE** : lunette (zoom fort en visée), gros dégâts, tir à la tête ×2,5.

Les armes supplémentaires sont **accrochées aux murs** (10 emplacements répartis sur la carte, une arme par emplacement). Il suffit de passer dessus pour la ramasser : elle donne ses munitions et bascule dessus.

## Carte

Carte inspirée de la structure de *Mirage* (site A au nord-est, site B à l'ouest, couloir central, fenêtre, palais, appartements, boutique et zone CT à l'est). Elle est reconstruite avec des primitives : aucun asset de Valve n'est utilisé, et la disposition n'est pas exacte au mètre près.

Les murs du couloir central et de la zone CT ont des **fenêtres** : on peut tirer à travers (la vitre ne bloque pas les balles), mais on ne peut pas passer. Les murs pleins bloquent les balles, et le bot ne tire pas à travers eux.

## Règles

- Un round se gagne au premier à **5 frags**. Le match se gagne en **3 rounds**.
- Réapparition rapide (0,8 s) avec 1 s d'invulnérabilité, du côté opposé à l'adversaire.
- Entre les rounds : boutique de 20 s. L'argent vient des éliminations ($300 par frag).
- Chaque round repart avec vie pleines et l'équipement de départ : SMG avec 30 + 180 munitions, sans autre arme. À chaque réapparition, les munitions reviennent à 30/180. L'argent et les achats restent pour le match.
- Armure : 150 au départ, recharge de 55/s après 1 s sans dégâts. Elle absorbe 70 % des dégâts.
- Dégâts des attaques du joueur ×1,25.
- Vie de départ : **100 pour l'hôte**, **160 pour l'invité** (en multi). Solo : 100.
- Overdrive de 8 s (cadence ×2,2, munitions infinies), rechargé par les frags, sur PC uniquement.

## Contrôles

- **Clavier / souris** : WASD, souris pour viser, clic gauche tir, clic droit visée, Maj sprint, Espace saut, Ctrl ou X glissade, C accroupi, 1–3 armes, molette ou Q arme précédente, R recharge, F Overdrive, Échap pause.
- **Manette** : stick gauche déplacement, stick droit visée, A saut, B glissade, X recharge, LB/RB armes, LT visée, RT tir, Select Overdrive, Start pause.
- **Tactile (paysage)** : stick gauche déplacement, glisser à droite pour regarder, boutons FIRE / JUMP / R / MENU. Pas de glissade, de visée ni d'Overdrive. Le changement d'arme se fait en ramassant les armes aux murs.
- **Pseudo** : saisi dans le menu titre (12 caractères max), affiché au-dessus de la tête de l'adversaire. Mémorisé sur l'appareil.
- **Chat et emotes** : ouvrir le MENU (ou Échap) pour écrire dans le chat (les 4 derniers messages s'affichent à l'écran quelques secondes) et lancer une danse, un salut ou un GG visibles par l'adversaire.
- **Sensibilité caméra** : réglable dans le menu titre et dans la pause (40 à 200 %), pour la souris comme pour le tactile. Mémorisée sur l'appareil.

## Structure

- `index.html` : HUD, menus (titre, multi, code, lobby, pause avec chat et emotes, boutique, fin de match) et contrôles tactiles.
- `js/game.js` : moteur, carte, armes, armes murales, pseudo, chat, réseau PeerJS, phases de round et musique.

## Limites connues

- Le réseau est pair à pair : l'hôte arbitre les scores et les phases, mais chaque joueur déclare ses propres dégâts. Ce n'est pas anti-triche.
- Les modèles sont des primitives géométriques. Aucun modèle 3D généré ni piste audio n'est intégré ; la musique est synthétisée.
- La carte n'a pas de différences de hauteur (pas de palais surélevé ni d'escaliers).
- Pause locale : elle ne suspend pas l'adversaire ; les événements de phase reçus pendant la pause sont appliqués à la reprise.
- Le duel en réseau n'a pas été testé avec deux personnes réelles : la sandbox ne joint pas le serveur PeerJS.

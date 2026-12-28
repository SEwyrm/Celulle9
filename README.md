# CELLULE9 — Container Port Duel

Duel 1 contre 1 jouable dans le navigateur (three.js r128 + PeerJS, sans build).

- **MODE SOLO** : s'entraîner contre un adversaire local qui se déplace et tire. Kills et morts affichés. Pas de réseau.
- **MODE MULTI** : inviter un ami avec un lien (1 contre 1).

## Lancer

Servir le dossier en HTTP (ex. `python3 -m http.server 8000`) puis ouvrir http://localhost:8000.
Le multijoueur passe par le serveur de signalisation PeerJS (`0.peerjs.com`) : il doit être joignable.

## Jouer

Mode multi :
1. **MODE MULTI** puis **INVITER UN AMI** crée un salon. Il affiche un **code à 6 caractères** et un lien à copier.
2. Ton ami ouvre le lien et clique sur **REJOINDRE**, ou choisit **REJOINDRE AVEC UN CODE** et tape le code.
3. Quand il est connecté, l'hôte clique sur **LANCER LE DUEL** (compte à rebours de 3 s).

## Règles

- Un round se gagne au premier à **5 frags**. Le match se gagne en **3 rounds**.
- Réapparition rapide après une élimination (0,8 s) avec 1 s d'invulnérabilité, à l'opposé de l'adversaire.
- Entre les rounds : boutique de 20 s. L'argent vient des éliminations ($300 par frag).
- Chaque round repart avec munitions et vie pleines ; l'argent et les achats restent pour le match.
- Armure : 150 au départ, recharge de 55/s après 1 s sans dégâts. Elle absorbe 70 % des dégâts.
- Dégâts des attaques du joueur ×1,25. Pas d'auto-dégâts explosifs.
- Coffres d'armes répartis sur la carte (14 par round) : fusil à pompe, roquettes ou grenades. Le joueur part avec fusil, couteau et grenades.
- Tir à la tête ×2,5. Overdrive de 8 s (cadence ×2,2, munitions infinies) rechargé par les frags, sur PC uniquement.

## Contrôles

- **Clavier / souris** : WASD, souris pour viser, clic gauche tir, clic droit visée (lunette à point rouge et FOV réduit), Maj sprint, Espace saut, Ctrl ou X glissade, C accroupi, 1–5 armes, molette ou Q arme précédente, R recharge, G grenade, V couteau, F Overdrive, Échap pause.
- **Manette** : stick gauche déplacement, stick droit visée, A saut, B glissade, X recharge, Y couteau, LB/RB armes, LT visée, RT tir, Select Overdrive, Start pause.
- **Tactile (paysage)** : stick gauche déplacement, glisser à droite pour regarder, boutons FIRE / JUMP / R / Q / MENU. Pas de glissade, de visée ni d'Overdrive sur mobile.

## Structure

- `index.html` : HUD, menus (titre, lobby, rejoindre, pause, boutique, fin de match) et contrôles tactiles.
- `js/game.js` : moteur, carte, armes, réseau PeerJS, phases de round et musique calme.

## Limites connues

- Le réseau est pair à pair : l'hôte arbitre les scores et les phases, mais chaque joueur déclare ses propres dégâts. Ce n'est pas un jeu anti-triche.
- Les projectiles (roquettes, grenades) ne sont visibles que chez celui qui tire ; l'adversaire voit l'explosion.
- Les modèles sont des primitives géométriques. Aucun modèle 3D généré ni piste audio n'est intégré ; la musique est synthétisée.
- Pause locale : elle ne suspend pas l'adversaire, et les événements de phase reçus pendant la pause sont appliqués à la reprise.
- Pas testé avec un vrai second joueur en réseau : la sandbox ne joint pas le serveur PeerJS. Le mode solo, le lobby et le tactile (émulation mobile) ont été testés.
- Le tir tactile se fait en maintenant FIRE ; un tap court tire une balle.

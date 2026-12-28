# CELLULE9 — Container Port Overrun

FPS 3D jouable dans le navigateur (three.js r128, sans build).

## Lancer

Ouvrir `index.html` via un serveur statique (ex. `python3 -m http.server 8000`), puis aller sur http://localhost:8000.
Les pointeurs (souris / gamepad / tactile) et l'audio demandent un clic initial.

## Contrôles

- **Clavier / souris** : WASD déplacement, souris visée, clic gauche tir, clic droit visée (point rouge), Maj sprint, Espace saut, Ctrl (ou X) glissade, C accroupi, 1–5 armes, molette ou Q pour l'arme précédente, R recharge, G grenade, V couteau, F Overdrive, Échap pause.
- **Manette** : stick gauche déplacement, stick droit visée, A saut, B glissade, X recharge, Y couteau, LB/RB armes, LT visée, RT tir, Select Overdrive, Start pause.
- **Tactile (paysage)** : stick gauche déplacement, glisser à droite pour viser, boutons FIRE / AIM / JUMP / SLIDE / R / Q / OD / MENU.

## Jeu

- 8 vagues de survie, avec des améliorations cumulables entre les vagues.
- Vague 8 : boss exo-suit à 3 phases (noyau faible, renforts, tirs de roquettes à zone télégraphiée).
- Armure 150 au départ, recharge de 55/s après 1 s sans dégâts.
- Dégâts des attaques joueur ×1,25 ; pas de dégâts ennemis augmentés ni d'auto-dégâts explosifs.
- Tirs à la tête ×2,5, noyau ×2 ; glissade, saut et rang de style rapportent des points.
- Overdrive de 8 s : cadence ×2,2 et munitions infinies.

## Structure

- `index.html` : HUD, menus, styles et contrôles tactiles.
- `js/game.js` : moteur (scène, joueur, armes, IA, vagues, audio synthétisé).

## Limites connues

- Les modèles sont des primitives géométriques, pas des modèles hyperréalistes ; aucun modèle 3D généré par IA n'est intégré.
- La musique est synthétisée (oscillateurs) ; aucune piste audio n'est fournie.
- La visée utilise un FOV réduit et un point rouge 3D sur l'optique, pas une seconde caméra rendue dans une lunette.
- Les organes de visée mécaniques du fusil à pompe sont basiques.

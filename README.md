# CELLULE9 / THE HOUSE

Le dépôt contient actuellement deux bases distinctes :

- **THE HOUSE — 03:17** : prototype jouable dans le navigateur (racine et dossier `web/`).
- **CELLULE9 Unreal** : ancien prototype indépendant en wagons de transit. Il sert de base technique Unreal, mais **ce n'est pas encore THE HOUSE**.

## Direction du projet

La priorité validée est une refonte **PC en premier**, avec une ambition visuelle horrifique réaliste. La version iPhone sera adaptée ensuite, avec un profil de rendu et des contrôles tactiles dédiés.

Un rendu AAA ne peut pas être obtenu par de simples réglages graphiques. Il faudra intégrer et valider de vrais environnements et objets 3D, des matériaux PBR, des éclairages travaillés, des animations, une créature crédible et une mise en scène sonore. Aucun de ces éléments ne doit être considéré comme terminé tant qu'il n'est pas présent dans le projet et testé en jeu.

## THE HOUSE (prototype web actuel)

Horreur en vue subjective : revenir dans la maison familiale, comprendre la disparition de sa mère et en sortir. Entrée, salon, cuisine, bureau, chambre, grenier et cave ; énigmes, deux issues et sons synthétisés.

- **PC** · ZQSD / WASD ou flèches, souris, **E** agir, **F** lampe, **J** journal, **H** indice, **Maj** courir, **Échap** pause.
- **Mobile** · joystick à gauche, glisser pour regarder, boutons **ACTION** et **LAMPE**.
- **En local** · `python3 -m http.server` puis ouvrir `http://localhost:8000` (les modules ne se chargent pas en ouvrant le fichier directement).

| Fichier | Rôle |
| --- | --- |
| `web/game.js` | commandes, énigmes, évènements |
| `web/world.js` | construction de la maison |
| `web/story.js` | textes, objectifs, indices |
| `web/audio.js` | bande son |
| `web/art.js` | textures et visage |

## Base Unreal Engine 5.9

Le projet Unreal présent dans ce dépôt est encore un prototype en wagons. Il n'a pas encore été converti en maison et ne contient pas de bibliothèque d'assets réalistes.

### Première préparation PC

Le fichier `Config/DefaultEngine.ini` active maintenant une base de rendu PC avec Lumen, les réflexions Lumen, Virtual Shadow Maps, Nanite et l'anti-aliasing temporel. Ces options préparent le projet mais ne créent pas, à elles seules, des graphismes réalistes. La compilation et le rendu doivent être validés dans Unreal Engine 5.9.

### Étapes restantes avant une vraie version haut de gamme

1. Construire le niveau de la maison et remplacer progressivement le décor provisoire en wagons.
2. Intégrer des assets 3D de qualité professionnelle : architecture, mobilier, accessoires et créature.
3. Créer les matériaux PBR et les éclairages cinématiques, puis valider les performances sur PC.
4. Ajouter animations, interactions, séquences de peur et mixage audio.
5. Une fois la version PC stable, créer un profil mobile avec niveaux de détail, textures, éclairage et contrôles adaptés.

### État réel

La configuration graphique PC a été préparée dans le dépôt. **La refonte 3D de THE HOUSE n'est pas encore réalisée**, et aucune compilation Unreal ni validation visuelle n'a été effectuée dans cette session. Le prototype web reste la version jouable actuelle.

# CELLULE9

Ce dépôt contient deux prototypes : le jeu web **THE HOUSE — 03:17** (racine et dossier `web/`) et le prototype Unreal en wagon (dossiers `Source/`, `Config/`, `Content/`).

## THE HOUSE (web)

Horreur en vue subjective : revenir dans la maison familiale, comprendre la disparition de sa mère et en sortir. Entrée, salon, cuisine, bureau, chambre, grenier et cave ; énigmes, deux issues, sons synthétisés et apparitions désactivables.

- **PC** · ZQSD / WASD ou flèches, souris, **E** agir, **F** lampe, **J** journal, **H** indice, **Maj** courir, **Échap** pause.
- **Mobile** · joystick à gauche, glisser pour regarder, boutons **ACTION** et **LAMPE**.
- **En local** · `python3 -m http.server` puis ouvrir `http://localhost:8000` (les modules ne se chargent pas en ouvrant le fichier directement).

| Fichier | Rôle |
| --- | --- |
| `web/game.js` | commandes, énigmes, évènements |
| `web/world.js` | construction de la maison |
| `web/story.js` | textes, objectifs, indices (contient les solutions) |
| `web/audio.js` | bande son |
| `web/art.js` | textures et visage |

## Prototype Unreal

Prototype d’horreur en vue subjective sous Unreal Engine 5.9. Le joueur traverse trois wagons de transit et découvre un protocole dont les consignes deviennent inquiétantes.

### Direction artistique

Le projet associe une architecture de train rétro-industrielle à une administration clinique, dans l’esprit de *Severance*. Les panneaux émaillés, les banquettes cousues, les néons encastrés et les cadres de fenêtres sont générés en C++. La narration environnementale s’inspire de l’approche de *SOMA* et la tension des couloirs de celle de *P.T.* Les formes, sons et textes de CELLULE9 sont créés pour ce prototype.

### Démarrer sur PC

1. Installer Unreal Engine 5.9 et les outils de compilation C++ compatibles avec cette version.
2. Ouvrir `CELLULE9.uproject` et compiler le module si Unreal le demande.
3. Le script `Content/Python/init_unreal.py` crée les matériaux et les sons dans `/Game/CELLULE9_Art` au démarrage de l’éditeur. Vérifier le journal de sortie si cette étape échoue.
4. Ouvrir la carte `/Engine/Maps/Entry` si nécessaire, puis cliquer sur **Play**. Le wagon est généré au lancement du jeu.

Les anciennes cartes peuvent utiliser leur propre GameMode. Pour les conserver, ouvrir la carte Entry pour tester cette expérience.

### Commandes

- **PC** · ZQSD ou WASD pour marcher, souris pour regarder, **E** pour interagir.
- **Android et iOS** · glisser à gauche pour marcher, glisser à droite pour regarder, toucher **ACTION** pour interagir.

Valider le premier terminal ouvre la porte. Dans le deuxième wagon, activer les deux relais avant de valider le terminal. Dans le troisième, activer le dernier relais puis valider la sortie.

### Mobile

Le code tactile est intégré. Pour créer une application, configurer les outils Android ou iOS requis par Unreal puis utiliser **Package Project**. Le rendu utilise des matériaux simples, des lumières locales sans ombres et une géométrie regroupée. Les performances doivent être mesurées sur les appareils visés.

### Organisation

- `Source/CELLULE9` contient le jeu, les wagons, les interactions et le HUD.
- `Content/Python/init_unreal.py` génère les matériaux et les sons originaux dans l’éditeur.
- `Config` contient les réglages de démarrage et les commandes.

Les fichiers générés dans `Content/CELLULE9_Art` doivent être enregistrés dans le dépôt après la première ouverture pour les partager et préparer une compilation distribuée.

### État

Le code source est prêt pour une première compilation dans Unreal. La compilation, le rendu et les versions mobiles restent à valider dans l’éditeur et sur appareils.

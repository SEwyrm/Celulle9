# THE HOUSE — 03:17

Le dépôt conserve deux bases séparées :

- **Prototype web** : ancienne version jouable, conservée pour référence et pour les tests rapides.
- **THE HOUSE Unreal Engine 5.9** : nouvelle direction de production, PC en premier. Le projet est en cours de reconstruction ; le niveau généré est un premier blockout architectural et PBR, pas un jeu AAA terminé.

## Direction artistique

Horreur psychologique réaliste, maison familiale du nord de la France, fin d'automne, 03:17.
Palette : bois ancien brun froid, plâtre jauni, carrelage usé, métal oxydé, tissus délavés, lumière tungstène malade et extérieurs bleu pétrole.
Mise en scène : espaces domestiques crédibles, composition lisible, couloirs qui écrasent la perspective, fenêtres froides, sous-sol humide, forêt dense autour de la maison. Pas de néons décoratifs ni d'esthétique sci-fi.

## Construire le premier niveau Unreal

1. Ouvrir CELLULE9.uproject avec **Unreal Engine 5.9**.
2. Vérifier que le plugin **Python Editor Script** est activé, puis redémarrer l'éditeur si nécessaire.
3. Dans Unreal : **Tools → Execute Python Script**.
4. Exécuter Content/Python/build_the_house.py.
5. Le script crée les textures albedo, normal et ORM dans Saved/THE_HOUSE_PBR, les importe dans /Game/THE_HOUSE/Textures, construit les matériaux PBR et génère la map /Game/THE_HOUSE/Maps/L_House_Prototype.
6. Ouvrir cette map depuis le Content Browser et lancer Play. Le PlayerStart est placé dans l'entrée.

Le niveau source historique CELLULE9 / wagons est conservé. Le GameMode n'instancie plus le décor du train dans la map THE HOUSE et respecte le PlayerStart.

## État honnête du travail

- [x] Retour à la dernière base du jeu avant les changements de distribution/cache Cloudflare.
- [x] Séparation du GameMode historique et du niveau THE HOUSE.
- [x] Générateur d'environnement Unreal avec architecture, mobilier et neuf matériaux à textures PBR (albedo, normal, AO/roughness/metallic packés).
- [x] Éclairage pratique, fog et première composition intérieure, jardin forestier et sous-sol technique.
- [ ] Modèles sculptés/maillés de qualité production, UV propres et textures haute résolution.
- [ ] Animations de personnage et de créature, interactions complètes, cinématiques et sound design final.
- [ ] Compilation Unreal, validation visuelle et profil de performances PC.
- [ ] Adaptation iPhone seulement après validation PC.

**Important :** le générateur crée les assets et le niveau dans l'éditeur Unreal ; ces fichiers binaires .uasset / .umap sont générés localement par Unreal et ne sont pas présents dans Git tant qu'ils ne sont pas exportés/ajoutés. Le script doit encore être exécuté et validé dans Unreal 5.9. Aucune compilation ou validation en jeu n'est revendiquée ici.

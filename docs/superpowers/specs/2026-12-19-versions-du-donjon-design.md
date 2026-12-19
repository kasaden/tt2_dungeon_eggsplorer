# Versions du donjon — conception courte

Date : 2026-12-19. Approuvée dans la conversation (« A »).

## Intention

Le donjon Dungeon Eggsplorer change à chaque mise à jour du jeu. Le tableur communautaire garde
un onglet par version (8.4.2, ARCHIVE 8.1.2, 7.22.1…). Le site n'en connaît qu'une. On veut
qu'il garde plusieurs versions, choisies dans un menu, et on ajoute la 8.4.2.

Constat vérifié : `depths.json` actuel = onglet « ARCHIVE 8.1.2 », case par case (41 profondeurs),
avec trois cases que le propriétaire a passées en Event Bundle (Depth 1 C4 « Equip »,
Depth 2 A4 « Equip », Depth 3 E3 « Event Equip »).

## Objectifs

- Plusieurs versions du donjon, chacune complète (profondeurs, Overview, totaux).
- Le visiteur choisit la version ; la dernière s'ouvre par défaut ; le lien la garde (`?v=`).
- L'éditeur local choisit la version qu'il peint et peut en créer une nouvelle.
- Un script transforme un onglet du tableur exporté en CSV en fichier de version.
- La 8.4.2 est ajoutée avec ce script.

## Non-objectifs

- Importer les autres archives (7.22.1, 7.15, 7.11…) : possible plus tard avec le même script,
  mais certaines ont des perks que l'éditeur ne connaît pas.
- Comparer deux versions côte à côte.
- Lire le `.xlsx` directement (il faudrait une dépendance).

## Anti-objectifs

- Casser les liens déjà partagés (`?depth=<id>` de la 8.1.2).
- Inventer une case absente du tableur (la 8.4.2 n'a pas de case Start : elle n'en aura pas).
- Ajouter un outil à installer (le projet n'a aucune dépendance, ça reste ainsi).

## Approches considérées

1. **Un fichier par version + une liste** (`maps/versions.json`, `maps/<version>.json`) — retenue.
   Chaque fichier garde le format actuel de `depths.json`, le visiteur ne télécharge que la
   version affichée, et une correction de carte reste un diff lisible sur un seul fichier.
2. Un seul fichier avec toutes les versions : simple, mais le poids double à chaque version
   (≈ 380 Ko par version) et chaque visiteur télécharge tout.
3. Une copie du site par version (dossiers) : duplique le code, à écarter.

## Décisions

- **Données** : `maps/versions.json` = `{ "versions": ["8.4.2", "8.1.2"] }`, la plus récente en
  premier, la première est celle par défaut. `maps/<version>.json` = format actuel inchangé.
  `depths.json` devient `maps/8.1.2.json` (même contenu, mêmes id).
  Un identifiant de version = chiffres séparés par des points (`^\d+(\.\d+)*$`).
- **Visiteur** : un menu « Version » dans le bandeau du haut. Changer de version garde la même
  profondeur par son nom (Depth 12 → Depth 12) si elle existe, sinon ouvre l'Overview.
  `?v=` absent → dernière version. Lien ancien `?depth=<id>` sans `v` dont l'id n'existe pas dans
  la dernière version → on cherche l'id dans les autres versions et on ouvre celle qui l'a.
- **Éditeur** : même menu « Version » ; un bouton « + Version » crée une version (copie de celle
  affichée), demande son numéro et l'ajoute à la liste. Sauvegarde : `PUT /api/maps/<version>`.
- **Serveur** : remplace `PUT /api/depths` par `PUT /api/maps/<version>` ; refuse un numéro
  invalide ; écrit le fichier, ajoute la version à `versions.json` si elle est nouvelle, triée
  de la plus récente à la plus ancienne.
- **Import** : `node scripts/import-csv.js <fichier.csv> <version>` lit les blocs de grille
  (ligne d'en-tête A…I, 9 lignes numérotées, nom « Depth N » à gauche), traduit chaque abréviation
  du tableur selon l'onglet « Legends » (choix A) et refuse une abréviation inconnue en la nommant.
  « Equip » → Normal Equipment, « Event Equip » → Event Equipment, « X » → Lock-free.
  Il refuse d'écraser une version existante.
- **Contrôle** : `scripts/check-depths.js` vérifie la liste et chaque fichier ; la CI lance aussi
  les tests (`node --test`, intégré à Node, sans dépendance).

## Preuves attendues

- Importer l'onglet 8.1.2 redonne `maps/8.1.2.json` case par case, sauf les trois Event Bundle
  posés à la main.
- Les totaux de la 8.4.2 sur le site = le résumé de l'onglet (2900 Fire Stones, 4105 Diamonds,
  205 Crafting Shards, 49 Skill Points, 222 Pet Eggs, 360 Perk Tickets, 36 Fortune Hero Weapon,
  25/5/24/10/5/5 équipements Normal/Event/Rare/Legendary/Mythic/Unique, 3775 Raid Wild Cards,
  15/15 Silver, 6/6 Gold, 15/15 clés/serrures spéciales, 74 Lock-free).
- Rendu vérifié à 375 et 1440 px, au clavier, avec animations réduites.

## Laissé au constructeur

Le libellé exact et le style du menu (dans la lignée du bandeau actuel), les messages d'erreur.

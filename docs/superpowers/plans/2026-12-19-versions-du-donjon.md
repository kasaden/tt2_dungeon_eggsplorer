# Versions du donjon — plan d'implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** le site garde un donjon par version du jeu (menu « Version »), et la 8.4.2 est importée depuis le CSV du tableur.

**Architecture:** `maps/versions.json` liste les versions (la plus récente d'abord), `maps/<version>.json` garde le format actuel de `depths.json`. Un module `lib/versions.js` (Node) porte les règles des numéros de version ; `scripts/import-csv.js` convertit un onglet exporté en CSV. Le visiteur et l'éditeur lisent la liste puis le fichier choisi.

**Tech Stack:** HTML, CSS, JS sans dépendance ; Node 18+ pour le serveur local, les scripts et `node --test`.

**Spec:** `docs/superpowers/specs/2026-12-19-versions-du-donjon-design.md`

## Global Constraints

- Aucune dépendance npm, aucun outil de build (CONTRIBUTING.md).
- Identifiant de version : `^\d+(\.\d+)*$` ; tri du plus récent au plus ancien, numéro par numéro (8.10 > 8.4.2 > 8.4 > 8.1.2).
- Format d'un fichier de version = format actuel : `{ version: 1, gridSize: 9, depths: [{ id, name, cells[81] }] }`, texte de case ≤ 32 caractères.
- Import, choix A : `Equip` → `Normal Equipment`, `Event Equip` → `Event Equipment`, `X` → `🔓\nLock-free`. Couleurs = celles des `ITEMS` de `edit.js`, fond `#59627f`, case vide `{ text: "", textColor: "#ffffff", bgColor: "#34363c" }`.
- Aucune case inventée : une abréviation inconnue arrête l'import en nommant la profondeur, la case et le texte.
- CI sur Node 20 ; tests lancés par `node --test`.

## Review Focus

- Changer de version dans l'éditeur pendant qu'une sauvegarde est en attente : la sauvegarde part vers la version qu'on quittait, jamais vers la nouvelle. → test manuel Task 5 (peindre, changer de version dans les 350 ms, relire les deux fichiers).
- Ancien lien partagé `?depth=<id 8.1.2>` sans `v` : ouvre la 8.1.2 sur cette profondeur. → vérification Task 4.
- `?v=` inconnu ou fichier de version manquant : message d'erreur lisible, pas de page vide. → vérification Task 4.
- Numéro de version malveillant dans l'URL de sauvegarde (`../x`) : refusé par le serveur. → test Task 1 (`isVersionId`) + curl Task 3.
- Cellule CSV entre guillemets avec retour à la ligne ou `""` : lue comme une seule cellule. → test Task 2.

---

### Task 1: règles des numéros de version

**Files:** Create `lib/versions.js`, `tests/versions.test.js`

**Interfaces — Produces:**
- `isVersionId(id: string): boolean`
- `compareVersions(a: string, b: string): number` (négatif si `a` est plus récent : sert à trier du plus récent au plus ancien)
- `addVersion(list: string[], id: string): string[]` (nouvelle liste triée, sans doublon, ne modifie pas `list`)

- [ ] Step 1: tests — `isVersionId("8.4.2")` true ; `"8"` true ; `""`, `"8."`, `"../x"`, `"8.4.2 "`, `"v8"` false. `["8.1.2","8.10","8.4","8.4.2"].sort(compareVersions)` → `["8.10","8.4.2","8.4","8.1.2"]`. `addVersion(["8.1.2"], "8.4.2")` → `["8.4.2","8.1.2"]` ; `addVersion(["8.4.2"], "8.4.2")` → `["8.4.2"]` ; la liste d'entrée reste inchangée ; `addVersion([], "x")` lève une erreur.
- [ ] Step 2: `node --test tests/versions.test.js` → FAIL (module absent).
- [ ] Step 3: implémenter (CommonJS, `module.exports`).
- [ ] Step 4: `node --test tests/versions.test.js` → PASS.

### Task 2: import d'un onglet CSV

**Files:** Create `scripts/import-csv.js`, `tests/import-csv.test.js`

**Interfaces — Consumes:** `isVersionId`, `addVersion`. **Produces:**
- `parseCsv(text: string): string[][]` (RFC 4180, BOM et CRLF tolérés)
- `extractDepths(rows: string[][]): { name: string, grid: string[][] }[]` (bloc = ligne `A`…`I` consécutifs, 9 lignes numérotées `1`…`9` dans la colonne à gauche de `A`, nom `Depth N` cherché à gauche de cette colonne dans ces 9 lignes ; erreur si le nom manque)
- `convertTile(text: string): { text, textColor, bgColor } | null` (`null` = abréviation inconnue)
- `buildVersion(depths, idPrefix: string): { version: 1, gridSize: 9, depths }` (lève une erreur listant toutes les cases inconnues, « Depth 3 E4: unknown tile "foo" »)
- CLI : `node scripts/import-csv.js <csv> <version> [--out <file>]`. Sans `--out` : écrit `maps/<version>.json`, l'ajoute à `maps/versions.json`, refuse si le fichier existe. Avec `--out` : écrit seulement ce fichier.

Table de `convertTile` (couleur de texte entre parenthèses, fond `#59627f`) :
`N FS` → `N 🔥` (#f0a22e) · `N dias` → `N 💎` (#54d7ef) · `N shards` → `N\nCrafting Shards` (#dca84b) · `N egg(s)` → `N\nPet Eggs` (#9dd49d) · `N SP` → `N\nSkill Points` (#e5c95b) · `N Perk Ticket(s)` → `N\nPerk Tickets` (#e996a9) · `N Wild Card(s)` → `N\nRaid Wild Cards` (#ca91da) · `N Cards` → `N\nCard Fragments` (#d0b6ea) · `Fortune Weapon` → `Fortune Hero Weapon` (#92bfe5) · `Fortune Scroll` → `Fortune Hero Scroll` (#b9a0dc) · `Equip`/`Event Equip`/`Rare Equip`/`Legend Equip`/`Mythic Equip`/`Unique Equip` → `Normal Equipment` (#ffffff) / `Event Equipment` (#e3949f) / `Rare Equipment` (#80aee0) / `Legendary Equipment` (#dba34b) / `Mythic Equipment` (#b891d4) / `Unique Equipment` (#76cbc2) · `Silver Key|Lock` → `🔑\nSilver Key` / `🔒\nSilver Lock` (#d6d6d7) · `Gold …` idem (#dfb654) · `<Nom> Key|Lock` → `🔑\n<Nom> Key` / `🔒\n<Nom> Lock` (#b69bd5) · `X` → `🔓\nLock-free` (#a3d2af) · `⇧` → `↑`, `⇩` → `↓`, `Start` → `🚩\nStart` (#ffffff) · `?` → `❓\nUnknown` (#c9ccd6) · vide → case vide.

- [ ] Step 1: tests — `parseCsv('a,"b\nc",d\r\n"x""y",,z')` → `[["a","b\nc","d"],["x\"y","","z"]]` ; un CSV construit avec un bloc (`Depth 7`, `X` en B2, `6 FS` en A1, `⇩` en I9) donne via `extractDepths` + `buildVersion` : nom `Depth 7`, cellule 0 `{text:"6 🔥",textColor:"#f0a22e",bgColor:"#59627f"}`, cellule 10 `🔓\nLock-free`, cellule 80 `↓`, les autres vides ; chaque ligne de la table ci-dessus a son assertion `convertTile` ; `convertTile("5 dusts")` → `null` ; `buildVersion` sur une grille contenant `5 dusts` en E4 lève une erreur contenant `Depth 7 E4: unknown tile "5 dusts"`.
- [ ] Step 2: `node --test tests/import-csv.test.js` → FAIL.
- [ ] Step 3: implémenter ; ids `depth-<prefix>-<n>` (prefix = version sans points).
- [ ] Step 4: `node --test` → PASS.
- [ ] Step 5 (preuve) : exporter l'onglet « ARCHIVE 8.1.2 » du `.xlsx` en CSV (bloc par bloc, script jetable hors dépôt), lancer `--out` dessus, comparer à `depths.json` : noms et 81 × 41 cases identiques sauf Depth 1 C4, Depth 2 A4, Depth 3 E3 (Event Bundle posés à la main).

### Task 3: données par version, serveur, contrôle, CI

**Files:** Move `depths.json` → `maps/8.1.2.json` ; Create `maps/versions.json` (`{ "versions": ["8.1.2"] }`) ; Modify `server.js`, `scripts/check-depths.js`, `.github/workflows/check.yml`, `.gitignore`.

- `server.js` : `PUT /api/maps/<version>` (refus 400 si `!isVersionId`), écrit `maps/<version>.json` (tmp + rename), puis `versions.json` via `addVersion` ; répond `{ ok, depths, versions }`. `/api/depths` disparaît.
- `check-depths.js` : lit `maps/versions.json` (tableau non vide, ids valides, uniques, déjà triés), vérifie chaque fichier avec les règles actuelles, signale tout `maps/*.json` absent de la liste. Sortie : `maps ok: 8.4.2 (46 depths), 8.1.2 (41 depths)`.
- CI : `node scripts/check-depths.js`, `node --test`, `node --check` sur `index.js edit.js server.js lib/versions.js scripts/*.js`.
- `.gitignore` : `maps/*.tmp` au lieu de `depths.json.tmp`.
- [ ] Vérif : `node scripts/check-depths.js` → `maps ok: 8.1.2 (41 depths)` ; `curl -X PUT …/api/maps/..%2Fx` → 400 ; un PUT valide sur une version de test crée le fichier et l'ajoute à la liste (puis nettoyage).

### Task 4: menu Version côté visiteur

**Files:** Modify `index.html`, `index.js`, `style.css`.

- Bandeau : `<label class="version-picker">Version <select id="versionSelect"></select></label>`, visible à toutes les largeurs ; option la plus récente marquée « (latest) ».
- Chargement : `maps/versions.json`, puis `?v=` si présent dans la liste, sinon la première. `?v=` inconnu → message d'erreur dans `loadError` nommant la version, et on ouvre la dernière.
- Lien sans `v` avec `depth=<id>` absent de la version par défaut → on charge les autres versions une par une et on ouvre celle qui a l'id.
- Changer de version : même profondeur par son nom si elle existe, sinon Overview ; `openLoot` et la cible sont remis à zéro ; l'URL reçoit `v`.
- [ ] Vérif navigateur : ouverture par défaut ; changement 8.4.2 ↔ 8.1.2 sur Depth 12 et Depth 44 ; ancien lien d'une profondeur 8.1.2 ; `?v=9.9`.

### Task 5: menu Version côté éditeur

**Files:** Modify `edit.html`, `edit.js`.

- Bandeau : même sélecteur + bouton `+ Version` (prompt du numéro, refus si invalide ou déjà présent, copie de la version affichée avec de nouveaux ids).
- `scheduleSave` capture la version et le tableau de profondeurs ; changer de version envoie d'abord la sauvegarde en attente.
- Sauvegarde : `PUT api/maps/<version>` ; après création, la liste vient de la réponse du serveur.
- [ ] Vérif navigateur (Review Focus 1) puis `git diff --stat maps/` propre après annulation des essais.

### Task 6: importer la 8.4.2

- [ ] `node scripts/import-csv.js "<csv 8.4.2>" 8.4.2` → `maps/8.4.2.json`, liste `["8.4.2","8.1.2"]`.
- [ ] Totaux via `collectLoot` de `index.js` (chargé dans Node avec un faux `document`) = résumé de l'onglet (valeurs de la spec).

### Task 7: documentation et rendu

- [ ] README et CONTRIBUTING : `maps/`, `?v=`, l'import CSV, `/api/maps`.
- [ ] Captures 375 et 1440 px (visiteur et éditeur), Tab sur toute la page, réduire les animations, `npx impeccable detect` sur l'URL locale.

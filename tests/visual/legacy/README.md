# Référence au pixel près des anciennes applications ForMenu (lot L1 de la v2)

> **Dans le dépôt.** Ce dossier contient les scripts, pas les captures. Par rapport au dossier de travail décrit plus bas :
> - les captures, comparaisons, journaux et la session admin vont dans `sortie/` (variable `FORMENU_SORTIE`), ignoré par git ;
> - le verrou est `${TMPDIR:-/tmp}/formenu-v2.lock` (variable `FORMENU_VERROU`) ;
> - les worktrees des anciens dépôts sont dans `FORMENU_WT` (par défaut `~/clonedrepo/_ext/goal-wt`) ;
> - la comparaison avec la prod demande `FORMENU_REF_PROD=<dossier passage-1 des captures de prod>`, conservé hors dépôt ;
> - `.env.local` (jeton local, compte de test) est créé à côté des scripts par `preparer-strapi-local.sh`, en mode 600, et ignoré par git ;
> - installation : `npm install` ici (Playwright 1.64.1 et pngjs), puis `npx playwright install chromium`.

Ce dossier fige le rendu des trois anciennes applications ForMenu, rejouées en local sur une copie de la base de production :

- la **carte** (`For-Hives/formenu`, app.formenu.fr) ;
- l'**admin** du restaurateur (`For-Hives/admin-formenu`, admin.formenu.fr) ;
- la **vitrine** (`For-Hives/formenu-front`, formenu.fr).

Chaque écran de la v2 (Next 16 + Payload 3, branche `v2` de For-Hives/formenu) devra être comparé à ces captures, page à page.

Les scripts sont aussi versionnés dans la branche `v2`, sous `tests/visual/legacy/`. Les captures, le dump, la session admin et les identifiants restent hors dépôt.

## Ce qui tourne

| Service | Port | Version | Remarque |
|---|---|---|---|
| Postgres 16 (docker `formenu-l1-db`) | 5562 | `postgres:16-alpine` | Dump de prod du 02/11/2026, restauré tel quel |
| Strapi `api-formenu@main` | 1347 | `a62e001` | Node 22.23.4, `strapi start` sans panneau admin |
| Strapi `api-formenu@56d28ae` | 1348 | `56d28ae` | Version en prod au moment de `references/formenu/passage-1` |
| carte `formenu@main` | 3341 | `9bd9974` | Node 20.20.2, `next start` → Strapi :1347 |
| admin `admin-formenu@main` | 3342 | `8a27024` | Node 20.20.2 → Strapi :1347 |
| vitrine `formenu-front@master` | 3343 | `5327c28` + correctif local | Node 24, Next 16.2.9 → Strapi :1347 |
| carte `formenu@17a0c67` | 3351 | `17a0c67` | Version en prod au moment de `passage-1` → Strapi :1348 |

Les worktrees sont dans `~/clonedrepo/_ext/goal-wt/l1-*`. Ce sont des têtes détachées, sans aucun commit.

### Pourquoi deux versions de la carte

Les captures de prod (`references/formenu/passage-1`) datent du 02/11 à 11 h 19, heure de Paris. Les correctifs de sécurité #342 (carte) et #293 / #299 (API) ont été fusionnés après.

- La fidélité de la réplique se prouve donc avec la paire qui était **en ligne au moment des captures**, soit `17a0c67` + `56d28ae`.
- La référence pour la v2 est `main`.
- Les deux donnent les mêmes pixels sur les 57 captures de la carte (voir les résultats).

## Préparer la machine (une fois)

1. **Dump de prod, en lecture seule.** `formenu-pgdump.sh` (dans le scratchpad, hors dépôt) reprend `formenu-psql.sh` avec `default_transaction_read_only=on` forcé. Les identifiants sont lus dans Coolify et ne sont jamais affichés.
   ```sh
   formenu-pgdump.sh -Fc --no-owner --no-privileges -f formenu-dump/strapi-prod-2026-11-02.dump   # 285 Ko (format personnalisé, compressé), mode 600
   ```
   Le dump reste dans `scratchpad/formenu-dump/`. Il contient des hachages de mots de passe et de jetons : ne jamais le publier ni le committer.
2. **Postgres local et restauration.** La seule erreur, `transaction_timeout`, est sans effet : le dump vient de pg_dump 18 et le serveur est un 16.
   ```sh
   docker run -d --name formenu-l1-db -e POSTGRES_USER=strapi -e POSTGRES_PASSWORD=formenu_local -e POSTGRES_DB=strapi -p 127.0.0.1:5562:5432 postgres:16-alpine
   PGPASSWORD=formenu_local pg_restore -h 127.0.0.1 -p 5562 -U strapi -d strapi --no-owner --no-privileges formenu-dump/strapi-prod-2026-11-02.dump
   ```
3. **Worktrees et dépendances.** Les lockfiles des anciens dépôts n'ont pas bougé. On reprend donc les `node_modules` déjà installés par `cp -a --reflink=always` (btrfs) :
   - API : depuis `goal-wt/api-293` ;
   - carte main : depuis `formenu-342` ;
   - carte 17a0c67 : depuis `formenu-main` ;
   - admin : depuis `admin-token`.

   La vitrine n'a pas de lockfile. Elle s'installe par `npm install --ignore-scripts`, ce qui donne 545 paquets, avec Next 16.2.9, React 18.3.1 et Tailwind 3.4.19 après correctif.
4. **Fichiers d'environnement locaux** (mode 600, ignorés par git, jamais committés) :
   - chaque Strapi a son `.env` avec des secrets aléatoires locaux et `DATABASE_*` vers :5562. `API_TOKEN_SALT` et `JWT_SECRET` sont identiques entre les deux Strapi ;
   - chaque Next a son `.env.local` avec `NEXT_PUBLIC_API_URL` vers le Strapi local et `API_TOKEN` (et `NEXT_PUBLIC_API_TOKEN` pour 17a0c67) ;
   - l'admin a en plus `NEXTAUTH_SECRET` et `NEXTAUTH_URL=http://127.0.0.1:3342` ;
   - la vitrine a `FORMENU_API_URL=http://127.0.0.1:1347`.
5. **Jeton et compte de test.** Lancer `./preparer-strapi-local.sh ~/clonedrepo/_ext/goal-wt/l1-api/.env`. Le script n'agit que sur 127.0.0.1 et ne fait rien de plus s'il est relancé.
   - Il donne au jeton « app et admin formenu (lecture) » (id 3, mêmes droits qu'en prod : `allCompany` et `content-website.find`) une clé locale, et neutralise le jeton full-access.
   - Il inscrit le restaurateur de test et le rattache au restaurant 1, « Les pieds dans l'eau ».
   - Les valeurs vont dans `./.env.local` (mode 600) : `FORMENU_LOCAL_API_TOKEN`, `FORMENU_TEST_EMAIL`, `FORMENU_TEST_PASSWORD`. Le mot de passe respecte la regex de connexion de l'admin.

## Rejouer

```sh
./demarrer.sh build     # Postgres, 2 Strapi, puis build des 4 Next un par un sous flock, puis next start
./demarrer.sh           # même chose sans rebuild
./capturer-tout.sh      # connexion admin, 2 passages × (carte, admin, vitrine, carte 17a0c67), puis toutes les comparaisons
```

Pour une seule cible ou un seul écran :

```sh
node capturer.mjs <sortie> --cible carte|carte-prod|admin|vitrine [--etat etat-admin.json] [--filtre telephone/resto-panier]
node comparer.mjs <dossier-a> <dossier-b> <dossier-résultat>   # seuil 0 : un seul canal différent = écart
```

`connexion.mjs` ouvre une session next-auth avec le compte de test et l'écrit dans `etat-admin.json` (mode 600). C'est une session locale, à ne pas committer. La capture elle-même bloque tout ce qui n'est pas un GET.

## Ce qui rend la capture déterministe

- **Horloge du navigateur** figée au 02/11/2026 à 12:00 (Europe/Paris) par `clock.install` et `pauseAt`. Le hasard est figé par une graine (repris du script de prod).
- **Horloge des serveurs.** `faketime` n'est pas installé. On charge donc `serveur/horloge.cjs` par `NODE_OPTIONS=--require`, dans Strapi et dans les trois Next (build et exécution). L'heure démarre au même instant que le navigateur puis avance normalement. Une horloge figée bloquerait les délais des pools et des sessions. `TZ=Europe/Paris`.
  - Données relevées dans la base : `available_date_start` et `available_date_end` sont vides pour tous les menus, plats et ingrédients. L'abonnement du restaurant de démo court du 2023-11-01 au **2034-11-01**.
  - Aucun filtre de date ne peut donc changer le rendu entre aujourd'hui et cette date. L'horloge serveur sert surtout au pied de page de la vitrine (« Copyright © 2026 »).
- **Polices locales.**
  - La carte et l'admin utilisent `next/font/google`, téléchargé au build puis servi par l'app elle-même.
  - La vitrine charge Inter et Lexend par `<Script rel="stylesheet">`, ce qui ne charge rien. Tout hôte hors machine est bloqué, Google Fonts compris, donc le rendu est celui de la police de repli, comme en prod. Les icônes viennent de `material-icons`, en local.
- **Réseau.** Seuls `127.0.0.1` et `r2-formenu.andy-cinquin.fr` (médias, lecture publique) sont autorisés. Le reste est bloqué et compté dans le manifeste (`hors_machine_bloquees`). Une seule requête vers `*.formenu.fr` ou `*.formenu.net` fait échouer la capture. Résultat : **0 requête vers la production** dans les 744 captures.
- **Animations.** Les animations WAAPI sont terminées et les animations infinies annulées.
  - L'horloge de la page est avancée par pas, y compris entre deux prises de la boucle de stabilité. Sans cela, le curseur de pagination NextUI et la transition des onglets de la vitrine restaient figés dans un état intermédiaire.
  - Chaque image n'est retenue qu'après deux prises identiques octet par octet, **et** un DOM identique entre ces deux prises (balises, attributs, styles en ligne, sans les scripts). Au moins trois prises par écran. Une capture qui ne converge pas en 12 prises est une **erreur** (le passage échoue), pas un simple avertissement.
  - **Contre-épreuve du DOM** : une fois la paire retenue, l'horloge avance encore et le DOM doit être resté le même, sinon la boucle repart.
  - **Zones de texte NextUI** (admin) : leur `transition-height` de 100 ms, relancée à chaque mesure de `react-textarea-autosize`, est coupée (`textarea{transition:none}`) : sans cela la hauteur était prise à mi-course, trois hauteurs en trois captures. La hauteur finale est inchangée (60 px pour « 12 Huîtres »).
  - **Onglets « Fonctionnalités » de la vitrine** : l'onglet cliqué perd le focus avant la capture. Le contour `:focus-visible` apparaissait une fois sur deux selon l'heuristique de Chromium ; c'est l'état au repos qui est figé.
  - **Curseur de pagination NextUI** (admin, téléphone) : il n'est posé (`data-moving`) qu'après un IntersectionObserver, parfois tard quand la machine est chargée. La capture attend qu'aucun `[data-slot="cursor"]` ne soit sans `data-moving`, en avançant l'horloge de la page.
  - **Images de la vitrine figées** (option `figerImages` de la cible `vitrine` seulement) : la capture CDP au-delà de l'écran change la taille de la vue, ce qui relance le choix dans `srcset` et une nouvelle requête `next/image` (servie avec `must-revalidate`). L'image de l'onglet « Intelligent ! » pouvait alors être peinte vide dans deux prises de suite. Avant la capture, chaque `<img>` reçoit `src = currentSrc` (la source déjà choisie pour cette taille d'écran) et perd `srcset`/`sizes` : même fichier, mêmes pixels. La carte et l'admin gardent le chemin d'origine, celui qui donne 0 pixel contre la prod.
- **Images.** Les réponses d'image sont retardées de 400 ms (`FORMENU_DELAI_IMAGES`), comme sur le réseau de prod.
  - Sans ce délai, Chromium rastérisait les trois fonds tournés de la carte (`CardBackground` : fixed, grayscale, opacity-10) dans l'un de deux états stables, avec 1 à 10 niveaux d'écart sur 38 000 à 112 000 pixels.
  - Avec ce délai, l'état obtenu est toujours celui de la prod.
- **Masques.** Un seul, dans `masques.json` : le curseur de pagination NextUI (36 × 36 px) est caché sur **téléphone** dans les six modales de plats et d'ingrédients (`modale`, `ajout`, `confirmation`), où il est recouvert par le fond de la modale. Le DOM est identique d'un passage à l'autre, mais Chromium peignait ou non ce calque transformé, une fois sur deux quand la machine est chargée. Il reste capturé partout ailleurs (listes, page 2). La règle s'applique aussi aux captures de la v2.
- **Disque et charge.** Une capture qui échoue (disque plein, serveur tombé) fait échouer le passage. Le 02/11, un disque plein passager a fait tomber le Strapi local au milieu d'un lancement : il a suffi de relancer `demarrer.sh` puis `capturer-tout.sh`.

## Résultats (02/11/2026)

Lancement complet du 02/11/2026 (`capturer-tout.sh`, deux passages, puis recapture des six modales téléphone après ajout du masque). Seuil 0 : un seul canal RGBA différent compte comme écart.

| Comparaison | Captures | Écarts | Pixels |
|---|---|---|---|
| Stabilité carte `main` (passage 1 / passage 2) | 57 | 0 | 0 |
| Stabilité admin `main` | 84 | 0 | 0 |
| Stabilité vitrine `master` | 45 | 0 | 0 |
| Stabilité carte à l'heure de capture (`17a0c67` + API `56d28ae`) | 57 | 0 | 0 |
| **Prod** (`references/formenu/passage-1`) contre carte locale à l'heure de capture | 33 en commun | 0 | 0 |
| **Prod** contre admin local, page de connexion | 3 | 0 | 0 |
| Carte à l'heure de capture contre carte `main` | 57 | 0 | 0 |

- Au total, 186 captures par passage (carte 57, admin 84, vitrine 45), plus 57 pour la carte à l'heure de capture, en 3 tailles (bureau 1440 × 900, tablette 768 × 1024, téléphone 390 × 844).
- **« 33 absentes »** dans la comparaison avec la prod : c'est la partie qui ne se recouvre pas. La prod n'a pas les écrans à états (filtres, recherche, panier rempli, plat déplié, catégorie inconnue) ; le local n'a pas les captures prod de l'admin et de la vitrine, comparées à part ou impossibles à comparer.
- **Vitrine : pas de preuve contre la prod.** formenu.fr et www.formenu.fr répondaient **503** (« no available server ») lors des captures de prod. La fidélité de la vitrine repose sur le code de `master` et sur le correctif de construction ci-dessous, qui ne touche ni au JSX ni aux styles.
- **Admin : seule la page de connexion** a une capture de prod. Elle est identique au pixel près. Les écrans connectés n'ont jamais été capturés en prod, on ne s'y connecte pas.
- Aucune requête vers `*.formenu.fr` ni `*.formenu.net` dans aucune capture (la capture échoue sinon).

## Correctifs locaux nécessaires à la construction (rien n'est poussé)

- **Vitrine `formenu-front@master` (5327c28)**, voir `vitrine-construction-locale.patch`.
  1. `tailwindcss` 4.3.1 → **3.4.19**. Le dépôt garde `postcss.config.js` (plugin `tailwindcss`), les directives `@tailwind` et un `tailwind.config.js` au format v3 : sous Tailwind 4, le build échoue.
     - On a préféré revenir à la version d'avant la montée Renovate (eb0fd8f) plutôt que de migrer vers `@tailwindcss/postcss`, qui changerait le preflight et des utilitaires, donc le rendu.
     - Les sources de `src/` de master sont identiques à celles de `924ded9`, le dernier commit en Tailwind 3. Seules les dépendances diffèrent.
  2. Les trois `fetch('https://api.formenu.fr/api/landing-blog-articles…')` (`blog.jsx`, `blog/[slug].jsx`) lisent `FORMENU_API_URL` avec le même repli. Sans cela, le build (`getStaticPaths`) et `/blog` liraient la prod.
  3. Le build se lance avec `next build --webpack`. Turbopack, par défaut sous Next 16, refuse `import … from '/public/food.png'` (`src/components/blog/Photos.jsx`). Ce changement porte sur la commande seulement, pas sur le code.
  - Next 16.2.9 accepte React 18.3.1 en Pages Router : aucun changement nécessaire de ce côté.
- **Carte, admin et API** : aucun changement de code. Seuls les fichiers d'environnement locaux sont ajoutés.
  - Au démarrage, le plugin de documentation de Strapi réécrit `src/extensions/documentation/documentation/1.0.0/full_documentation.json` dans les deux worktrees de l'API. Ce fichier généré n'influe pas sur les réponses de l'API ; il n'est pas poussé.
- **Base locale** (jamais la prod) : le jeton id 3 reçoit une clé locale, le jeton id 1 est neutralisé, et le restaurateur de test est ajouté et rattaché au restaurant 1.

## Comparer la v2 page à page

1. Lancer la v2 avec la même base de démo (seed « Les pieds dans l'eau ») et la même horloge (`FORMENU_HEURE_FIXE`, ou `serveur/horloge.cjs`).
2. Ajouter dans `pages.mjs` une cible `v2-carte`, `v2-admin` ou `v2-vitrine` qui reprend les **mêmes noms de capture**, avec les chemins de la colonne « URL v2 attendue » ci-dessous.
3. Lancer `node capturer.mjs <sortie-v2> --cible v2-…`, puis `node comparer.mjs reference/passage-1/<app> <sortie-v2> <résultat>`.
4. Seuil 0. Chaque écart voulu (prix barrés et 0 €, badge Crustacés, 404 réels, libellés corrigés…) est listé et masqué précisément, ou sa nouvelle référence est validée par Andy.

Notes pour la v2 :

- Les numéros de catégorie de la carte (`/les-pieds-dans-l-eau/10`, `11`, `12`, `1` à `4`) sont imprimés en QR codes. Le seed doit les garder ou les rediriger.
- La prod répond **200 avec error.js** (« Oups ! Une erreur est survenue ») pour un slug ou une catégorie inconnus. C'est ce rendu qui est figé (`app-404`, `resto-categorie-inconnue`). Un vrai 404 en v2 est un écart voulu.
- `/menu_final.svg` n'existe pas dans l'admin (307 vers la connexion en local, image cassée en prod aussi) : l'illustration de la page de connexion est absente des deux côtés.

### Table de correspondance ancienne URL → nouvelle URL

| App | Capture | Ancienne URL | Connecté | URL v2 attendue |
|---|---|---|---|---|
| carte | `app-accueil` | `app.formenu.fr/` | non | app.formenu.fr/ (réécrit vers /carte) |
| carte | `resto-carte` | `app.formenu.fr/les-pieds-dans-l-eau` | non | app.formenu.fr/les-pieds-dans-l-eau |
| carte | `resto-categorie-10` | `app.formenu.fr/les-pieds-dans-l-eau/10` | non | app.formenu.fr/les-pieds-dans-l-eau/10 (même numéro, ou redirection) |
| carte | `resto-categorie-11` | `app.formenu.fr/les-pieds-dans-l-eau/11` | non | app.formenu.fr/les-pieds-dans-l-eau/11 (même numéro, ou redirection) |
| carte | `resto-categorie-12` | `app.formenu.fr/les-pieds-dans-l-eau/12` | non | app.formenu.fr/les-pieds-dans-l-eau/12 (même numéro, ou redirection) |
| carte | `resto-categorie-1` | `app.formenu.fr/les-pieds-dans-l-eau/1` | non | app.formenu.fr/les-pieds-dans-l-eau/1 (même numéro, ou redirection) |
| carte | `resto-categorie-2` | `app.formenu.fr/les-pieds-dans-l-eau/2` | non | app.formenu.fr/les-pieds-dans-l-eau/2 (même numéro, ou redirection) |
| carte | `resto-categorie-3` | `app.formenu.fr/les-pieds-dans-l-eau/3` | non | app.formenu.fr/les-pieds-dans-l-eau/3 (même numéro, ou redirection) |
| carte | `resto-categorie-4` | `app.formenu.fr/les-pieds-dans-l-eau/4` | non | app.formenu.fr/les-pieds-dans-l-eau/4 (même numéro, ou redirection) |
| carte | `resto-panier` | `app.formenu.fr/les-pieds-dans-l-eau/cart` | non | app.formenu.fr/les-pieds-dans-l-eau/cart |
| carte | `app-404` | `app.formenu.fr/page-inexistante-reference` | non | app.formenu.fr/page-inexistante-reference (vrai 404 = écart voulu) |
| carte | `resto-categorie-inconnue` | `app.formenu.fr/les-pieds-dans-l-eau/999999` | non | app.formenu.fr/les-pieds-dans-l-eau/999999 |
| carte | `resto-plat-deplie` | `app.formenu.fr/les-pieds-dans-l-eau/1` | non | app.formenu.fr/les-pieds-dans-l-eau/1 |
| carte | `resto-filtres-ouverts` | `app.formenu.fr/les-pieds-dans-l-eau/1` | non | app.formenu.fr/les-pieds-dans-l-eau/1 |
| carte | `resto-filtres-tri-ouvert` | `app.formenu.fr/les-pieds-dans-l-eau/1` | non | app.formenu.fr/les-pieds-dans-l-eau/1 |
| carte | `resto-filtres-selection` | `app.formenu.fr/les-pieds-dans-l-eau/1` | non | app.formenu.fr/les-pieds-dans-l-eau/1 |
| carte | `resto-recherche` | `app.formenu.fr/les-pieds-dans-l-eau/1` | non | app.formenu.fr/les-pieds-dans-l-eau/1 |
| carte | `resto-recherche-appliquee` | `app.formenu.fr/les-pieds-dans-l-eau/1` | non | app.formenu.fr/les-pieds-dans-l-eau/1 |
| carte | `resto-panier-rempli` | `app.formenu.fr/les-pieds-dans-l-eau/1` | non | app.formenu.fr/les-pieds-dans-l-eau/cart |
| admin | `admin-connexion` | `admin.formenu.fr/auth/signin` | non | formenu.fr/admin/connexion (308 depuis /auth/signin) |
| admin | `admin-connexion-erreurs` | `admin.formenu.fr/auth/signin` | non | formenu.fr/admin/connexion |
| admin | `admin-404` | `admin.formenu.fr/page-inexistante-reference` | non | formenu.fr/admin/page-inexistante-reference |
| admin | `admin-deja-connecte` | `admin.formenu.fr/auth/signin` | oui | formenu.fr/admin/connexion (connecté) |
| admin | `admin-tableau-de-bord` | `admin.formenu.fr/` | oui | formenu.fr/admin |
| admin | `admin-cartes` | `admin.formenu.fr/cartes` | oui | formenu.fr/admin/cartes |
| admin | `admin-carte-detail` | `admin.formenu.fr/cartes/5` | oui | formenu.fr/admin/cartes/<id de « Menu de base »> |
| admin | `admin-carte-modale-plat` | `admin.formenu.fr/cartes/5` | oui | formenu.fr/admin/cartes/<id> (modale plat) |
| admin | `admin-carte-modale-plat-ingredients` | `admin.formenu.fr/cartes/5` | oui | formenu.fr/admin/cartes/<id> (sous-vue ingrédients) |
| admin | `admin-carte-modale-plat-allergenes` | `admin.formenu.fr/cartes/5` | oui | formenu.fr/admin/cartes/<id> (sous-vue allergènes) |
| admin | `admin-carte-modale-ajout` | `admin.formenu.fr/cartes/5` | oui | formenu.fr/admin/cartes/<id> (ajout de plat) |
| admin | `admin-carte-confirmation` | `admin.formenu.fr/cartes/5` | oui | formenu.fr/admin/cartes/<id> (confirmation de suppression) |
| admin | `admin-categories` | `admin.formenu.fr/categories` | oui | formenu.fr/admin/categories |
| admin | `admin-categories-modale` | `admin.formenu.fr/categories` | oui | formenu.fr/admin/categories (modification) |
| admin | `admin-categories-modale-plats` | `admin.formenu.fr/categories` | oui | formenu.fr/admin/categories (sous-vue plats) |
| admin | `admin-categories-ajout` | `admin.formenu.fr/categories` | oui | formenu.fr/admin/categories (ajout) |
| admin | `admin-categories-confirmation` | `admin.formenu.fr/categories` | oui | formenu.fr/admin/categories (suppression) |
| admin | `admin-plats` | `admin.formenu.fr/plats` | oui | formenu.fr/admin/plats |
| admin | `admin-plats-modale` | `admin.formenu.fr/plats` | oui | formenu.fr/admin/plats (modification) |
| admin | `admin-plats-ajout` | `admin.formenu.fr/plats` | oui | formenu.fr/admin/plats (ajout) |
| admin | `admin-plats-confirmation` | `admin.formenu.fr/plats` | oui | formenu.fr/admin/plats (suppression) |
| admin | `admin-ingredients` | `admin.formenu.fr/ingredients` | oui | formenu.fr/admin/ingredients |
| admin | `admin-ingredients-page-2` | `admin.formenu.fr/ingredients` | oui | formenu.fr/admin/ingredients (page 2) |
| admin | `admin-ingredients-modale` | `admin.formenu.fr/ingredients` | oui | formenu.fr/admin/ingredients (modification) |
| admin | `admin-ingredients-ajout` | `admin.formenu.fr/ingredients` | oui | formenu.fr/admin/ingredients (ajout) |
| admin | `admin-ingredients-confirmation` | `admin.formenu.fr/ingredients` | oui | formenu.fr/admin/ingredients (suppression) |
| admin | `admin-profil` | `admin.formenu.fr/profil` | oui | formenu.fr/admin/profil |
| admin | `admin-profil-mot-de-passe` | `admin.formenu.fr/profil` | oui | formenu.fr/admin/profil (onglet mot de passe) |
| vitrine | `vitrine-accueil` | `formenu.fr/` | non | formenu.fr/ |
| vitrine | `vitrine-tarifs` | `formenu.fr/` | non | formenu.fr/#pricing (prix barrés, 0 € = écart voulu) |
| vitrine | `vitrine-faq` | `formenu.fr/` | non | formenu.fr/#faq |
| vitrine | `vitrine-blog` | `formenu.fr/blog` | non | formenu.fr/blog |
| vitrine | `vitrine-blog-formenu-presentation` | `formenu.fr/blog/formenu-presentation` | non | formenu.fr/blog/formenu-presentation |
| vitrine | `vitrine-blog-stage` | `formenu.fr/blog/stage` | non | formenu.fr/blog/stage |
| vitrine | `vitrine-programme-dapport-daffaires` | `formenu.fr/programme-dapport-daffaires` | non | formenu.fr/programme-dapport-daffaires (hors navigation) |
| vitrine | `vitrine-programme-mode-alternatif` | `formenu.fr/programme-dapport-daffaires` | non | formenu.fr/programme-dapport-daffaires |
| vitrine | `vitrine-404` | `formenu.fr/page-inexistante-reference` | non | formenu.fr/page-inexistante-reference |
| vitrine | `vitrine-menu-mobile` | `formenu.fr/` | non | formenu.fr/ (menu mobile ouvert) |
| vitrine | `vitrine-fonctionnalites-2-pratique` | `formenu.fr/` | non | formenu.fr/#features |
| vitrine | `vitrine-fonctionnalites-3-facile` | `formenu.fr/` | non | formenu.fr/#features |
| vitrine | `vitrine-fonctionnalites-4-intelligent` | `formenu.fr/` | non | formenu.fr/#features |
| vitrine | `vitrine-fonctionnalites-5-malin` | `formenu.fr/` | non | formenu.fr/#features |
| vitrine | `vitrine-fonctionnalites-6-legal` | `formenu.fr/` | non | formenu.fr/#features |

## Fichiers

- `capturer.mjs` : capture, reprise de `references/formenu/capturer.mjs`, avec cibles, actions, session et recadrage.
- `pages.mjs` : la liste des 62 écrans, leurs interactions et leur URL v2.
- `comparer.mjs` : comparaison stricte, inchangée.
- `connexion.mjs` : session admin locale.
- `preparer-strapi-local.sh` : jeton local et restaurateur de test.
- `demarrer.sh` : lancement des 7 services.
- `capturer-tout.sh` : les deux passages et toutes les comparaisons, y compris la page de connexion de l'admin contre la prod.
- `serveur/horloge.cjs` : horloge serveur décalée.
- `vitrine-construction-locale.patch` : correctifs locaux de la vitrine.
- `reference/passage-{1,2}/{carte,admin,vitrine}/` : la référence, 186 captures par passage, avec `.png`, `.txt`, `.serveur.html`, `.dom.html` et `manifeste.json`.
- `essai-precedent/` : le lancement précédent de `capturer-tout.sh`, remplacé à chaque lancement.
- `carte-heure-de-capture/passage-{1,2}/` : la carte 17a0c67.
- `comparaisons/` : `comparaison.json` et les images de différence.
- `journaux/` : les journaux de build, de serveur et de capture.

## Comparer la v2 (à partir du lot L2)

- La v2 construite tourne sur `http://127.0.0.1:3360` (`next start -p 3360`, base de développement semée par `npm run seed`).
- `pages.mjs` exporte `PORTES_V2` : les écrans déjà portés, par application. La cible `v2-vitrine` (et plus tard `v2-carte`,
  `v2-admin`) ne capture que ceux-là, sous les mêmes noms que la référence :
  ```sh
  node capturer.mjs <sortie>/v2/passage-1/vitrine --cible v2-vitrine
  node comparer.mjs reference/passage-1/vitrine <sortie>/v2/passage-1/vitrine <résultat>   # écrans absents côté v2 = pas encore portés
  ```
- `v2-isolation-css.mjs` vérifie qu'une page de chaque groupe de routes ne charge que sa feuille (témoin `--formenu-feuille`)
  et ses polices : vitrine (Material Icons, polices de repli comme avant), carte (Lato, Fraunces), gestion (Kanit, Playpen Sans,
  uicons), 404 globale (feuille de la vitrine), `/cms` (aucune des trois).

Lot L2 (02/11/2026) : `vitrine-404` (404 globale) identique à la référence, **0 pixel** sur 3 tailles, stable entre deux passages.

## Lot L4 : carte publique (02/11/2026)

La carte v2 se capture sur l'hôte de la carte, `http://app.localhost:3360` (réécrit vers `/carte` comme app.formenu.fr),
serveur lancé avec `serveur/horloge.cjs` et la base de développement semée :

```sh
node capturer.mjs <sortie>/stricte --cible v2-carte --sans-masques   # écart réel
node capturer.mjs <sortie>/masquee --cible v2-carte                  # icônes cachées comme dans l'ancienne carte
node comparer.mjs reference/passage-1/carte <sortie>/masquee <résultat>
```

| Comparaison (seuil 0) | Captures | Résultat |
|---|---|---|
| v2 masquée contre la référence `carte main` | 57 | **51 à 0 pixel** ; 6 écarts voulus (404) |
| v2 stricte contre la référence | 57 | 10 identiques, 41 qui ne diffèrent que sur les icônes, 6 écarts voulus (404) |
| v2 stricte contre v2 masquée (deux passages) | 57 | 16 à 0 pixel, dont les 6 écrans 404 ; 41 qui ne diffèrent que dans les zones d'icônes (34 004 pixels au total, exactement l'écart strict hors 404) |

« MASQUE-DEPLACE » sur les 45 écrans à 0 pixel de la comparaison masquée : la règle n'existe que côté v2 (`cibles`), les
listes de zones diffèrent donc, pas les pixels.

Écarts voulus, et rien d'autre :

1. **Icônes des médias visibles.** Icônes de catégorie et logos sont peints en `mask-image` (`CustomSvgComponents`).
   L'ancienne carte les chargeait depuis `r2-formenu.andy-cinquin.fr`, qui ne renvoie pas `Access-Control-Allow-Origin` :
   un masque d'une autre origine exige CORS, il ne se chargeait pas et l'icône restait invisible, en prod comme dans la
   référence. En v2 les médias sont servis par la même origine (`/api/media/file/…`) et s'affichent. La règle
   `[style*="/api/media/file/"]` de `masques.json` (cible `v2-carte` seulement) les cache pour prouver que tout le reste
   est identique.
2. **404 réels** (`app-404`, `resto-categorie-inconnue`). L'ancienne carte plantait sur un slug ou une catégorie inconnus et
   affichait `error.js` (« Oups ! »). La v2 affiche le `not-found.js` de la carte (« Vous êtes perdu ? »), avec
   `noindex`. Le statut HTTP reste 200 : le `loading.js` de l'ancienne carte, gardé, ouvre le flux avant la vérification.

Contrôles faits avant la capture : CSS compilée de la carte identique à celle de l'ancienne (mêmes sélecteurs ; seules les
notations de couleur du minifieur changent), 26 fichiers de police identiques (sha256), octets de `/_next/image`
identiques pour un fond et une photo de plat. Aucune requête vers la prod ni vers R2 pendant les captures v2, aucun
email, hachage ou jeton dans le HTML servi.

## Lot L5 : vitrine (02/11/2026)

La vitrine v2 se capture sur `http://127.0.0.1:3360` (cible `v2-vitrine`, les 15 écrans de la vitrine), serveur lancé avec
`serveur/horloge.cjs` et la base de développement semée (les deux articles du blog viennent du seed).

Les écarts voulus sont cachés **des deux côtés** par trois règles de `masques.json` (cibles `vitrine` et `v2-vitrine`) :
la référence de l'ancienne vitrine est donc recapturée avec ces règles (`--cible vitrine`, serveur :3343), puis comparée à la v2.

```sh
node capturer.mjs <sortie>/ref-masquee --cible vitrine --paralleles 1          # ancienne vitrine, mêmes règles
node capturer.mjs <sortie>/v2-m1 --cible v2-vitrine --paralleles 1             # v2, passages 1 et 2
node capturer.mjs <sortie>/v2-stricte --cible v2-vitrine --sans-masques --paralleles 1
node comparer.mjs <sortie>/ref-masquee <sortie>/v2-m1 <résultat>
```

| Comparaison (seuil 0) | Captures | Résultat |
|---|---|---|
| Ancienne vitrine recapturée avec les règles L5 contre la référence L1 | 45 | 21 à 0 pixel ; 24 qui ne diffèrent que dans les zones cachées (aucune page sans règle ne change) |
| **v2 masquée contre l'ancienne vitrine masquée**, passage 1 | 45 | **45 à 0 pixel**, mêmes dimensions |
| v2 masquée contre l'ancienne vitrine masquée, passage 2 | 45 | **45 à 0 pixel** |
| Stabilité v2 (passage 1 contre passage 2) | 45 | 45 à 0 pixel |
| v2 stricte (`--sans-masques`) contre la référence L1 | 45 | 21 identiques (404, FAQ, onglets « Fonctionnalités ») ; 24 dont l'écart tient dans les zones de prix et de liens du pied de page (195 946 pixels au total), mêmes dimensions partout |

Après ces passages, les liens vers `/admin/inscription` ont reçu `prefetch={false}` : la route n'existe qu'au lot L8, et
son préchargement restait ouvert dans le navigateur, ce qui empêchait `networkidle` (30 s d'attente par capture) et faisait
échouer `v2-isolation-css.mjs`. Recapture de l'accueil et des tarifs après ce changement : 6 captures à 0 pixel contre
l'ancienne vitrine masquée, 10 s par capture ; isolation des feuilles : 5 pages, 0 échec.

« MASQUE-DEPLACE » sur `vitrine-blog` (bureau, tablette) : la ligne du copyright cachée n'est pas au même endroit des deux
côtés (voir l'écart 2), les pixels sont identiques.

Écarts voulus, et rien d'autre :

1. **Tarifs.** Dans chaque formule, les deux lignes de prix (`59.99€` et `/mois`) deviennent « 0 € » suivi de l'ancien prix
   barré (`59,99 €/mois`), puis « Gratuit et open source (MIT) », lien vers `/open-source`. Même hauteur de ligne : la
   section garde ses dimensions aux trois tailles (1181, 2303 et 2555 px de haut).
2. **Pied de page.** Le lien « Programme d'apport d'affaires » sort de la navigation (la page est gardée, sans index) ;
   « Open source » et « Légal » (mentions légales) prennent sa place. À eux deux ils sont plus étroits que l'ancien lien :
   le pied de page garde le même nombre de lignes partout (mesuré sur l'ancienne vitrine). Sur `/blog` seulement, ce pied
   de page est centré et prend la largeur de ses liens : la ligne du copyright glisse de 17 px en bureau et tablette
   (troisième règle, `vitrine-blog` seulement).
3. **Liens sans effet sur les pixels.** « Commencer maintenant » et les trois « ça m'intéresse ! » mènent à
   `/admin/inscription` au lieu de `mailto:` ; « Prix » et « Fonctionnalité » du pied de page pointent vers `/#pricing` et
   `/#features` (cassés hors de l'accueil avant). « Nous contacter », « Je veux en savoir plus ! » et « Contact » restent
   des `mailto:contact@formenu.fr`.

Gardé à l'identique, volontairement :

- l'extrait des articles est inséré tel quel (Markdown brut, comme avant) ;
- « n'hésitezpas » dans la FAQ : le compilateur de l'ancienne vitrine retirait cette espace, la v2 la colle pour garder les
  pixels (coquille à corriger après validation) ;
- les polices de repli (Inter et Lexend n'étaient jamais chargées) ;
- le script qui retire les rôles ARIA des onglets « Fonctionnalités ».

Contrôles faits avant la capture : sélecteurs de la CSS compilée identiques, hors classes du code mort de l'ancienne
vitrine (Card, Newsletter, Loader), jamais utilisées par une page ; octets de `/_next/image` identiques pour l'illustration
de l'accueil ; HTML des deux articles produit par remark identique à l'octet (sha256, testé dans
`tests/int/vitrine.int.spec.ts`) ; textes visibles de chaque capture identiques à la référence hors zones masquées.

## Lots L6-L7 : admin des restaurateurs (03/11/2026)

L'admin v2 se capture sur `http://127.0.0.1:3360` (cible `v2-admin` : les 28 écrans de l'ancien admin, mêmes noms,
chemins sous `/admin`), avec une session ouverte par `connexion.mjs --v2`. Le seed crée le restaurateur de démo avec les
valeurs du compte de test L1 (email, mot de passe, prénom, nom, `FORMENU_DEMO_USERNAME`).

```sh
node connexion.mjs http://127.0.0.1:3360 <sortie>/etat-admin-v2.json --v2
node capturer.mjs <sortie>/v2 --cible v2-admin --etat <sortie>/etat-admin-v2.json --paralleles 1
node comparer.mjs reference/passage-1/admin <sortie>/v2 <résultat>
node capturer.mjs <sortie>/nouveaux --cible v2-admin-nouveaux --etat <sortie>/etat-admin-v2.json --paralleles 1   # écrans L7
node e2e-admin.mjs <sortie>/etat-admin-v2.json             # écritures L6 de bout en bout, vérifiées en base (puis npm run seed)
node e2e-admin-cartes.mjs <sortie>/etat-admin-v2.json      # parcours L7 de bout en bout (écrit dans la base de dev)
```

- Le serveur des captures de l'admin tourne **sans** `serveur/horloge.cjs`. Le cookie de session de Payload expire
  selon l'heure du serveur : reculée de 16 h, elle le ferait expirer dès réception. L'admin n'affiche aucune date du
  serveur (« 01 Février - 24 Avril » est écrit en dur, comme avant).
- Les Server Actions exigent que l'origine du navigateur soit connue de Payload (`csrf`) : en local sur
  `http://127.0.0.1:3360`, lancer le serveur avec `FORMENU_ORIGINES=http://127.0.0.1:3360` (`SERVER_URL` vaut
  `http://localhost:3360`). Sans cela, les pages s'affichent mais chaque enregistrement répond « session expirée ».
- **Changement de l'outil**, pour les cibles de l'admin seulement (option `vueSeule` de `admin`, `v2-admin`,
  `v2-admin-nouveaux`) : `capturer.mjs` ne demande plus `captureBeyondViewport` pour une page qui tient dans la vue.
  La carte et la vitrine gardent le chemin d'origine (sur la carte, sans lui, la barre de défilement apparaît). Sur les tableaux de l'admin v2 (page de la hauteur de la vue), une prise sur deux était peinte sans la modale
  NextUI ouverte, et douze prises ne donnaient pas de paire identique (« INSTABLE »). L'ancien admin recapturé avec
  la nouvelle règle donne 76 écrans sur 84 à 0 pixel contre sa référence L1, et les 8 autres diffèrent seulement par
  le curseur de pagination NextUI (voir plus bas) : la règle ne change pas le rendu d'une page complète.

Ce qui garde l'écran identique :

- **Composants recopiés** de `admin-formenu@main` : 45 fichiers identiques hors lignes d'import. 8 sont adaptés à la
  session : connexion, déconnexion, liens sous `/admin`, interrupteurs (retour en arrière sur erreur), profil (qui
  s'enregistre). Le JSX des écrans ne change pas.
- **Données au format de l'ancienne API** (`src/lib/gestion/serveur/strapi.ts`), comparées dans
  `tests/int/gestion.int.spec.ts` aux réponses de l'ancien Strapi pour le compte de test (`tests/int/fixtures/strapi-admin/`).
- **Ordre des catégories de l'écran d'une carte** : l'ancien Strapi suivait l'ordre de sa relation carte → catégories
  (`categories_menu_links.category_order` : 2, 10, 4, 1, 3, 11, 12), pas `order`. Repris dans le champ `menuOrder`
  (extrait par `seed:extraire`, semé), que suit cet écran ; la carte publique garde `order`.
- **Logo** servi sous `/admin/menu_final.svg`, derrière la connexion comme avant (l'ancien middleware renvoyait
  `/menu_final.svg` vers la connexion) : cassé sur la page de connexion, visible une fois connecté.
- **Feuille** : `customConfNextui.js` reste hors du `content` de Tailwind, comme dans l'ancien admin. Une classe de ce
  fichier écrite ailleurs naîtrait dans la feuille et changerait tous les champs : c'est arrivé avec `border-cyan-900/25`
  dans les écrans L7 (bordure des champs plus foncée dans toutes les modales, constaté au deuxième passage). Un test de garde l'interdit désormais.
- **Contrôles avant capture** : CSS compilée aux mêmes sélecteurs que l'ancienne (30 514), plus 14 sélecteurs
  utilisés seulement par les écrans L7 ; 83 fichiers de police identiques (Kanit, Playpen Sans, uicons) ; octets de
  `/_next/image` identiques pour `pp.png` et l'illustration de la connexion.

| Comparaison (seuil 0) | Captures | Résultat |
|---|---|---|
| v2 (build final) contre la référence L1 | 84 | **76 à 0 pixel** ; 8 dans la zone du curseur de pagination NextUI (15 184 px) |
| v2 contre l'ancien admin recapturé avec le même outil | 84 | **80 à 0 pixel** ; 4 dans la zone du curseur (1 944 px) |
| Ancien admin recapturé contre sa propre référence L1 | 84 | 76 à 0 pixel ; 8 dans la zone du curseur (15 144 px) |
| Écrans nouveaux L7, passage 1 contre passage 2 | 15 | 15 à 0 pixel |
| Captures v2 instables (12 prises sans paire) | 84 + 30 | 0 |

Les écarts restants sont tous le curseur de pagination NextUI (pastille du numéro de page actif), peint ou non selon
la charge de la machine : tablette `admin-ingredients*` (5 captures, sous la liste) et téléphone `admin-categories`,
`admin-ingredients-modale`, `admin-ingredients-page-2`. L'ancien admin, recapturé, présente le même écart sur les mêmes
zones. Aucun masque n'a été ajouté : la règle L1 (curseur caché sur téléphone dans six modales) est inchangée.

Écrans nouveaux du lot L7 (référence v2 à valider par Andy, cible `v2-admin-nouveaux`) : création d'une carte,
réglages et arborescence, confirmation de suppression, ajout d'une catégorie, survol d'une carte de la liste (icône de
réglages qui apparaît à côté du crayon). Rien ne change au repos sur les écrans existants.

Parcours de bout en bout (navigateur, Server Actions réelles, vérification dans la base après rechargement), build final :
`e2e-admin.mjs` 28 étapes vertes (plat : image envoyée puis conservée, interrupteur, création, suppression ;
catégorie : création, modification, suppression ; ingrédient avec dates ; profil ; mot de passe ; déconnexion puis
reconnexion) et `e2e-admin-cartes.mjs` vert (carte créée, réglée, 3 catégories, ordre changé, activée, visible dans
cet ordre sur la carte publique, supprimée). Ce parcours a trouvé deux défauts, corrigés : le champ photo vide du profil
faisait refuser l'enregistrement, et une catégorie sans icône faisait planter la carte publique.

## Lots L8-L9 : comptes et page /demo (03/11/2026)

Écrans nouveaux, sans ancienne référence : cibles `v2-compte-nouveaux` (inscription, inscription en erreur, mot de
passe oublié, réinitialisation avec et sans jeton, confirmation avec et sans jeton ; jeton factice, rien n'est envoyé)
et `v2-vitrine-nouveaux` (`/demo`). Serveur `:3360` lancé avec `FORMENU_ORIGINES=http://127.0.0.1:3360`, base de
développement resemée, sans horloge décalée.

```sh
node capturer.mjs <sortie>/compte-1 --cible v2-compte-nouveaux --paralleles 1
node capturer.mjs <sortie>/demo-1 --cible v2-vitrine-nouveaux --paralleles 1
```

| Comparaison | Captures | Résultat |
|---|---|---|
| Écrans de compte, passage 1 contre passage 2 | 21 | 21 à 0 pixel |
| Écrans de compte, build final contre build précédent (logo, admin dynamique) | 21 | 21 à 0 pixel |
| `/demo`, passage 1 contre passage 2 | 3 | 3 à 0 pixel |
| Carte v2 (masquée) contre la capture L6 et contre la capture L4 | 57 | 57 à 0 pixel |
| Carte v2 contre la référence L1 | 57 | inchangé depuis L6 (mêmes 51 écrans, même total de 239 490 pixels) |
| Admin v2 contre la référence L1 | 84 | 77 à 0 pixel ; 7 dans la zone du curseur de pagination NextUI (15 127 px) |
| Admin v2 contre la capture L6 | 84 | 81 à 0 pixel ; 3 dans la zone du curseur (1 927 px) |
| Écrans L7 contre la capture L6 | 15 | 15 à 0 pixel |
| Vitrine v2 (masquée) contre l'ancienne vitrine masquée | 45 | 45 à 0 pixel (2 notes « masque déplacé » à 0 pixel) |
| Vitrine v2 contre la capture L5 | 45 | 45 à 0 pixel |
| Connexion (build final) contre la référence L1 | 6 | 6 à 0 pixel (le lien « J'ai oublié » ne change que son `href`) |

Le bouton « Je veux une demo » de l'accueil mène à `/demo` : seul son `href` change, 0 pixel.

## Lot L10 : relecture (routes de compte, seed) (03/11/2026)

Aucun changement d'interface. Build de f1d1344 et suivants, serveur `:3360` sur la base de développement, captures
comparées à celles des lots L8-L9 :

| Comparaison | Captures | Résultat |
|---|---|---|
| Écrans de compte contre L8 | 21 | 21 à 0 pixel |
| `/demo` contre L8 | 3 | 3 à 0 pixel |
| Carte v2 (masquée) contre L8 | 57 | 57 à 0 pixel |

# 🍔 ForMenu 🍔

#### _A digital menu for a whole new experience!_

![img.png](img.png)

**La carte digitale des restaurants, gratuite et open source (licence MIT).** Le restaurateur crée sa carte en ligne
(plats, allergènes, régimes, photos), la publie et imprime son QR code ; ses clients la consultent sur leur téléphone.

- Site : [formenu.fr](https://formenu.fr) · démo : [formenu.fr/demo](https://formenu.fr/demo) · créer un compte :
  [formenu.fr/admin/inscription](https://formenu.fr/admin/inscription)
- Une seule application **Next.js 16 + Payload CMS 3 + Postgres**, qui remplace depuis novembre 2026 les quatre dépôts
  de la v1 (carte, admin, API Strapi, vitrine), aujourd'hui archivés.
- Pas d'abonnement, pas de formule payante, aucune garantie : le service est fourni tel quel. Vous pouvez aussi
  l'héberger vous-même (voir « Déployer »).
- Questions, bugs, idées : les [issues](https://github.com/For-Hives/formenu/issues) et les pull requests sont les
  bienvenues.

## Lancer en local

Prérequis : Node 26 (`26.15.0` épinglé pour Volta dans `package.json` ; 22.23.5 et 24.22.3 au minimum marchent aussi, comme pour Payload), Docker.

```sh
docker compose up -d db         # Postgres de développement sur 127.0.0.1:5563
cp .env.example .env.local      # puis remplir PAYLOAD_SECRET et les comptes du seed (jamais committé)
npm install                     # si sharp tente une compilation : SHARP_IGNORE_GLOBAL_LIBVIPS=1 npm install
npm run seed                    # restaurant de démo fictif « Le Cormoran Bleu », super-admin, restaurateur de démo
npm run dev                     # http://localhost:3360 (même port que SERVER_URL)
```

| Adresse | Contenu |
|---|---|
| `/` | vitrine (formenu.fr) |
| `/carte/...` ou `app.localhost:<port>/<slug>` | carte publique (app.formenu.fr) |
| `/demo` | page de démonstration publique (carte du restaurant de démo, captures de l'admin) |
| `/admin` | administration des restaurateurs |
| `/admin/inscription` | inscription libre : email, mot de passe, nom du restaurant |
| `/cms` | Payload, réservé au super-admin |
| `/api` | API REST de Payload (contrôle d'accès par restaurant) |

## Organisation

- `src/app/(vitrine)`, `(carte)`, `(gestion)`, `(payload)` : un layout racine par ancienne application, avec ses polices et
  sa feuille (`src/styles/*.css`, Tailwind 4 : thème de la vitrine en CSS, carte et admin avec leur configuration JS par
  `@config`, l'admin avec le plugin HeroUI ; `compat-tailwind3.css` garde le rendu de Tailwind 3, palette comprise).
  `src/app/global-not-found.tsx` : 404.
- `src/proxy.ts` : réécriture `app.formenu.fr/<slug>` → `/carte/<slug>` (URL et QR codes inchangés), protection de `/admin`,
  anciennes URL `/auth/*`. Slugs réservés : `src/lib/slugs.ts` (routes et entrées de `public/`, `npm run slugs:reserves`).
- `src/payload/` : collections, cloisonnement par restaurant (`acces.ts`, `cloisonnement.ts`). Un restaurateur ne lit et
  n'écrit que chez lui ; le restaurant d'un document est imposé côté serveur ; aucune donnée de compte n'est publique.
- `src/migrations/` : migrations Postgres (`npx payload migrate` en production ; en développement le schéma est poussé).
- `seed/demo/donnees.json` : le jeu de démo, extrait de l'ancienne base Strapi par `npm run seed:extraire` (lecture seule,
  aucun compte). `npm run seed` le recrée avec les mêmes ids (URL de catégorie imprimées en QR codes) et les mêmes dates ;
  les médias sont recopiés depuis leurs URL publiques R2 et vérifiés par empreinte (`seed/demo/medias.sha256.json`).
  Relancé, il ne recrée que le restaurant de démo : types de plat et médias communs (dont se servent les autres
  restaurants) sont mis à jour sans être supprimés. En production : `npm run seed -- --production` avec les `S3_*` de
  l'application (voir `docs/deploiement-coolify.md` §5).
- Carte publique (lot L4) : `src/app/(carte)/carte/` (routes), `src/components/carte/` (composants recopiés à l'identique
  de l'ancienne carte), `src/lib/carte/` (stores, données fixes, lecture). `lecture.ts` lit Payload avec les droits du
  public (aucun jeton) ; `payloadVersStrapi.ts` reconstruit la réponse de l'ancienne API, qui passe par les mêmes mappers
  en liste blanche (`menuMappers.ts`). Les médias sont servis par la même origine (`/api/media/file/...`).
- Admin des restaurateurs (lots L6-L7) : `src/app/(gestion)/admin/` (pages), `src/components/gestion/` (composants
  recopiés de l'ancien admin, et `Cartes/` pour la gestion des cartes), `src/lib/gestion/`. Plus de jeton dans le
  navigateur : la session est le cookie HTTP-only de Payload, relu par chaque page et chaque Server Action
  (`actions.ts`) ; les opérations (`serveur/operations.ts`) appellent l'API locale avec `{ user, overrideAccess: false }`
  et rendent le format de l'ancienne API (`serveur/strapi.ts`, liste blanche). Variable du seed : `FORMENU_DEMO_USERNAME`
  (« Bonjour … » de la page de connexion).
- Cadre de l'admin (04/11/2026) : `src/components/gestion/Cadre/CadreAdmin.component.tsx` sur chaque page connectée
  (barre latérale à partir de `lg`, barre du haut et menu en dessous ; liens dans `src/lib/gestion/navigation.ts`).
  Tutoriel : `/admin/tutoriel`, visite guidée (`src/components/gestion/Tutoriel/`) dont les chapitres et les étapes
  sont dans `src/lib/gestion/tutoriel/chapitres.ts` ; les éléments expliqués portent un attribut `data-tuto`
  (vérifié par `tests/int/tutoriel.int.spec.ts`). Progression gardée par compte dans le navigateur (localStorage).
- Comptes (lot L8) : `src/lib/gestion/serveur/compte.ts` (inscription en une transaction : restaurant hors ligne +
  compte restaurateur non vérifié ; confirmation de l'email, qui met le restaurant en ligne ; mot de passe oublié),
  `src/lib/gestion/actions-compte.ts` (Server Actions), `src/lib/gestion/serveur/limites.ts` (limites de tentatives
  par IP, en mémoire), `src/payload/emails.ts` (emails en français, liens vers `/admin/verification` et
  `/admin/reinitialiser`). Pages : `/admin/inscription`, `/admin/verification`, `/admin/mot-de-passe-oublie`,
  `/admin/reinitialiser`, dans la mise en page de la connexion. Les routes REST de Payload `first-register`,
  `forgot-password`, `reset-password` et `verify` sont fermées dans la collection `Users` (routes 404 déclarées avant
  celles de Payload, garde `beforeOperation`), chemins encodés compris ; `src/proxy.ts` n'est qu'un renfort.
  La connexion par REST (`POST /api/users/login`, page `/cms`) a la même limite par IP que la page de connexion de
  l'admin (429 au-delà), et `/cms/forgot` renvoie vers `/admin/mot-de-passe-oublie`.
- Liste publique de app.formenu.fr (03/11/2026) : l'accueil de la carte ne liste que le restaurant de démo et les
  restaurants en ligne dont le restaurateur l'a accepté (champ `listePublique` de `companies`, faux par défaut, onglet
  « Mon restaurant » du profil ; seuls le restaurateur du restaurant et le super-admin le changent). Un restaurant non
  listé garde sa carte à son adresse (QR codes). Migration `20261103_171551_liste_publique`. L'API REST
  (`/api/companies`) ne donne au public que cette même liste : un restaurant en ligne non listé n'y apparaît pas.
- Emails : sans `RESEND_API_KEY`, ils sont écrits dans le journal du serveur (jamais envoyés). En production, Resend
  depuis `no-reply@andy-cinquin.com` (domaine déjà vérifié), voir [docs/deploiement-coolify.md](docs/deploiement-coolify.md).
- Démo (lot L9) : `src/app/(vitrine)/demo/page.tsx`, captures de l'admin dans `src/images/vitrine/demo/` (refaites par
  `node scripts/demo/captures-admin.mjs` avec le compte de test au nom fictif de `scripts/e2e/compte-test.ts`).
- `tests/int/` : tests d'intégration (base `formenu_test` dédiée). `tests/visual/legacy/` : référence au pixel près des
  anciennes applications et comparaison de la v2.
- Code (lot L13) : TypeScript strict dans tout `src/` (`allowJs: false`), sauf `src/app/(payload)/cms/importMap.js`,
  généré par Payload (ses types sont dans `importMap.d.ts`). Les scripts Node autonomes (`scripts/*.mjs`,
  `tests/visual/legacy/*.mjs`) restent en JavaScript. Biome 2 (`biome.json`, mêmes réglages que Taverne et Isabelle)
  remplace ESLint et Prettier.

## Vérifier

```sh
npm run typecheck && npm run lint                  # tsc (strict) et Biome, sans rien modifier
npm run check                                      # Biome : formate, trie les imports, corrige ce qui est sûr
npm run test:int                                   # API locale : cloisonnement, seed, routage
npm run build                                      # puis scripts/verifier-fuites.mjs : aucun secret dans .next/static
# API REST et /cms, serveur lancé sur la base de test :
DATABASE_URL=…/formenu_test FORMENU_FICHIERS=.tests-fichiers SERVER_URL=http://127.0.0.1:3361 npx next start -p 3361 &
FORMENU_TEST_URL=http://127.0.0.1:3361 npm run test:int
# Test de fumée (pages principales, base semée) sur le même serveur :
node scripts/ci/fumee.mjs http://127.0.0.1:3361
# Pixels et isolation des feuilles (voir tests/visual/legacy/README.md) :
cd tests/visual/legacy && node v2-isolation-css.mjs http://127.0.0.1:3360
```

La CI (`.github/workflows/ci.yml`) lance sur chaque PR, celles de Renovate comprises : typecheck, lint et tests
d'intégration ; puis construit l'image de production (`docker build`, donc `npm ci`, `next build` et le contrôle des
fuites), la démarre sur une base Postgres vide (migrations, `HEALTHCHECK`), sème la démo et passe le test de fumée
(`scripts/ci/fumee.mjs`) et les tests de l'API REST (`tests/int/http.int.spec.ts`) sur ce conteneur. Une mise à jour
qui casse le build, le démarrage ou une page principale n'est donc pas fusionnée. Un troisième job lance les tests de
bout en bout (Playwright, ci-dessous). `GET /api/health` répond 200 sans toucher à la base (surveillance).

## Tests de bout en bout (Playwright)

```sh
npm run build                 # une fois
npx playwright install chromium
npm run test:e2e              # base formenu_e2e recréée (scripts/e2e/preparer.sh) et serveur dédié sur :3361
```

Parcours couverts (`tests/e2e/`) : carte publique (QR codes, plat déplié, panier, page « perdu »), inscription,
email de confirmation (lu dans une boîte locale, `FORMENU_BOITE_EMAILS`), confirmation, connexion, cloisonnement,
mot de passe oublié, limite de tentatives (6e inscription en une minute refusée), gestion d'une carte de bout en bout
(catégories, sous-catégories, trois plats, ordre, activation, carte publique, suppression), page `/demo`, ingrédients,
fiche d'un restaurant dans `/cms`. `pages.spec.ts` ouvre aussi chaque page en bureau et en mobile (contenu, erreurs de
console, images).
Le compte de test (`FORMENU_E2E_EMAIL`, `FORMENU_E2E_PASSWORD`) et le super-admin jetable (`FORMENU_E2E_SUPERADMIN_*`)
sont créés dans `.env.local` s'ils manquent, jamais affichés.

## Déployer

Image `Dockerfile` (sortie standalone, migrations au démarrage), `docker-compose.coolify.yml` (application + Postgres)
et la procédure : [docs/deploiement-coolify.md](docs/deploiement-coolify.md). Le `docker-compose.yml` reste celui du
développement : Postgres, et un faux S3 pour les tests de bout en bout de la CI.

## Licence

MIT, see [LICENSE](LICENSE), with one exception: the website sections derived from the Tailwind UI templates (Salient and Spotlight) live in [`src/components/vitrine/tailwind-ui/`](src/components/vitrine/tailwind-ui/) and stay under the Tailwind UI license ([`licenses/tailwind-ui.md`](licenses/tailwind-ui.md)), not MIT. Reusing them outside ForMenu requires your own Tailwind UI license.

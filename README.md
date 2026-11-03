# 🍔 ForMenu 🍔

#### _A digital menu for a whole new experience!_

![img.png](img.png)

> **Branche `v2` : migration en cours.** ForMenu passe de quatre dépôts (carte, admin, API Strapi, vitrine) à **une seule
> application Next.js 16 + Payload CMS 3**, gratuite et open source. Le suivi est dans la PR « v2 » de ce dépôt.

## Lancer la v2 en local

Prérequis : Node `^22.23.4` ou `>=24.22.1` (épinglé pour Volta dans `package.json`), Docker.

```sh
docker compose up -d            # Postgres de développement sur 127.0.0.1:5563
cp .env.example .env.local      # puis remplir PAYLOAD_SECRET et les comptes du seed (jamais committé)
npm install                     # si sharp tente une compilation : SHARP_IGNORE_GLOBAL_LIBVIPS=1 npm install
npm run seed                    # restaurant de démo « Les pieds dans l'eau », super-admin, restaurateur de démo
npm run dev                     # http://localhost:3360 (même port que SERVER_URL)
```

| Adresse | Contenu |
|---|---|
| `/` | vitrine (formenu.fr) |
| `/carte/...` ou `app.localhost:<port>/<slug>` | carte publique (app.formenu.fr) |
| `/admin` | administration des restaurateurs |
| `/cms` | Payload, réservé au super-admin |
| `/api` | API REST de Payload (contrôle d'accès par restaurant) |

## Organisation

- `src/app/(vitrine)`, `(carte)`, `(gestion)`, `(payload)` : un layout racine par ancienne application, avec ses polices et
  sa feuille (`src/styles/*.css`, chacune avec sa configuration Tailwind 3 par `@config`). `src/app/global-not-found.jsx` : 404.
- `src/proxy.ts` : réécriture `app.formenu.fr/<slug>` → `/carte/<slug>` (URL et QR codes inchangés), protection de `/admin`,
  anciennes URL `/auth/*`. Slugs réservés : `src/lib/slugs.ts` (routes et entrées de `public/`, `npm run slugs:reserves`).
- `src/payload/` : collections, cloisonnement par restaurant (`acces.ts`, `cloisonnement.ts`). Un restaurateur ne lit et
  n'écrit que chez lui ; le restaurant d'un document est imposé côté serveur ; aucune donnée de compte n'est publique.
- `src/migrations/` : migrations Postgres (`npx payload migrate` en production ; en développement le schéma est poussé).
- `seed/demo/donnees.json` : le jeu de démo, extrait de l'ancienne base Strapi par `npm run seed:extraire` (lecture seule,
  aucun compte). `npm run seed` le recrée avec les mêmes ids (URL de catégorie imprimées en QR codes) et les mêmes dates ;
  les médias sont recopiés depuis leurs URL publiques R2 et vérifiés par empreinte (`seed/demo/medias.sha256.json`).
- Carte publique (lot L4) : `src/app/(carte)/carte/` (routes), `src/components/carte/` (composants recopiés à l'identique
  de l'ancienne carte), `src/lib/carte/` (stores, données fixes, lecture). `lecture.js` lit Payload avec les droits du
  public (aucun jeton) ; `payloadVersStrapi.js` reconstruit la réponse de l'ancienne API, qui passe par les mêmes mappers
  en liste blanche (`menuMappers.js`). Les médias sont servis par la même origine (`/api/media/file/...`).
- Admin des restaurateurs (lots L6-L7) : `src/app/(gestion)/admin/` (pages), `src/components/gestion/` (composants
  recopiés de l'ancien admin, et `Cartes/` pour la gestion des cartes), `src/lib/gestion/`. Plus de jeton dans le
  navigateur : la session est le cookie HTTP-only de Payload, relu par chaque page et chaque Server Action
  (`actions.js`) ; les opérations (`serveur/operations.ts`) appellent l'API locale avec `{ user, overrideAccess: false }`
  et rendent le format de l'ancienne API (`serveur/strapi.ts`, liste blanche). Variable du seed : `FORMENU_DEMO_USERNAME`
  (« Bonjour … » de la page de connexion).
- `tests/int/` : tests d'intégration (base `formenu_test` dédiée). `tests/visual/legacy/` : référence au pixel près des
  anciennes applications et comparaison de la v2.

## Vérifier

```sh
npm run typecheck && npm run lint
npm run test:int                                   # API locale : cloisonnement, seed, routage
npm run build                                      # puis scripts/verifier-fuites.mjs : aucun secret dans .next/static
# API REST et /cms, serveur lancé sur la base de test :
DATABASE_URL=…/formenu_test FORMENU_FICHIERS=.tests-fichiers SERVER_URL=http://127.0.0.1:3361 npx next start -p 3361 &
FORMENU_TEST_URL=http://127.0.0.1:3361 npm run test:int
# Pixels et isolation des feuilles (voir tests/visual/legacy/README.md) :
cd tests/visual/legacy && node v2-isolation-css.mjs http://127.0.0.1:3360
```

## License

MIT, see [LICENSE](LICENSE), with one exception: the website sections derived from the Tailwind UI templates (Salient and Spotlight) live in [`src/components/vitrine/tailwind-ui/`](src/components/vitrine/tailwind-ui/) and stay under the Tailwind UI license ([`licenses/tailwind-ui.md`](licenses/tailwind-ui.md)), not MIT. Reusing them outside ForMenu requires your own Tailwind UI license.

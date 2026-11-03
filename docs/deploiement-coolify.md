# Déployer ForMenu v2 sur Coolify

Une seule application (vitrine, carte publique, admin des restaurateurs, `/cms`) et une base Postgres **neuve**.
La base Strapi de la v1 n'est ni réutilisée ni modifiée : elle reste là pour revenir en arrière.

Ce document ne contient **aucune valeur secrète**. Les valeurs se posent dans Coolify (onglet « Environment
Variables »), jamais dans le dépôt.

## 1. Ressource Coolify

Deux possibilités, au choix :

- **Docker Compose** (le plus simple) : nouvelle ressource « Docker Compose » sur ce dépôt, branche `v2` puis `main`,
  fichier `docker-compose.coolify.yml`. Il contient l'application (`formenu`, construite par le `Dockerfile`) et sa base
  (`db`, `postgres:16-alpine`, volume `formenu-db`). Les images vont dans le bucket S3 (R2), obligatoire en production
  (§3, §4) : le volume `formenu-fichiers` ne sert que de repli et ne reçoit pas les médias du seed.
- **Application Dockerfile + base Postgres Coolify** : application « Dockerfile » sur ce dépôt (port 3000) et une base
  Postgres 16 créée à part dans Coolify (`formenu-payload`). `DATABASE_URL` reprend alors l'URL interne de cette base.
  Monter un volume persistant sur `/data`. Les quatre variables S3 (`S3_BUCKET`, `S3_ENDPOINT`, `S3_ACCESS_KEY_ID`,
  `S3_SECRET_ACCESS_KEY`) y sont obligatoires aussi, comme dans le compose, qui refuse de démarrer sans elles.

Au démarrage, le conteneur applique les migrations Payload (`src/migrations`, `FORMENU_MIGRER_AU_DEMARRAGE=1` dans
l'image) puis sert sur le port 3000. Le contrôle de santé interroge `/admin/connexion`.

## 2. Domaines

| Domaine | Rôle |
|---|---|
| `formenu.fr` | vitrine, `/demo`, `/blog`, admin des restaurateurs (`/admin`), `/cms` (super-admin) |
| `www.formenu.fr` | redirection vers `formenu.fr` (règle Traefik ou Cloudflare) |
| `app.formenu.fr` | carte publique : `app.formenu.fr/<slug>/<id de catégorie>` (QR codes imprimés, inchangés) |

Les trois noms pointent sur la même application. `CARTE_HOSTS` dit lesquels servent la carte. Pour une préproduction,
utiliser `beta.formenu.fr` et `app-beta.formenu.fr` avec les mêmes variables adaptées.

Derrière le proxy Cloudflare : choisir le mode SSL **Full (strict)**, pas « Flexible » (Traefik redirigerait en boucle
vers HTTPS), et poser `FORMENU_ENTETE_IP=cf-connecting-ip` (sinon toutes les limites de tentatives sont comptées sur
l'adresse de Cloudflare).

## 3. Variables d'environnement (noms seulement)

Obligatoires :

| Nom | Contenu |
|---|---|
| `DATABASE_URL` | URL Postgres de la base neuve (`postgres://…`). Avec le compose, elle est construite depuis `POSTGRES_*`. |
| `POSTGRES_PASSWORD` | (compose seulement) mot de passe de la base `db`. `POSTGRES_USER` et `POSTGRES_DB` ont une valeur par défaut. |
| `PAYLOAD_SECRET` | chaîne aléatoire longue (signature des sessions). Ne jamais la changer après la mise en ligne. |
| `SERVER_URL` | `https://formenu.fr` : origine de l'admin, des liens des emails et des requêtes authentifiées. |
| `CARTE_HOSTS` | `app.formenu.fr` (séparés par des virgules s'il y en a plusieurs). |
| `FORMENU_URL_CARTE` | `https://app.formenu.fr` : lien « Voir la carte de démonstration » de `/demo`. |
| `FORMENU_ORIGINES` | `https://app.formenu.fr` : autres origines acceptées pour les requêtes authentifiées. |

Figées au **build** (arguments de construction, à cocher « Build Variable » dans Coolify si l'option existe) :

| Nom | Contenu |
|---|---|
| `NEXT_PUBLIC_URL` | `https://app.formenu.fr` (bouton de langue de la carte). |
| `NEXT_PUBLIC_URL_ALT` | `https://app.formenu.fr`. |

Aucune autre variable `NEXT_PUBLIC_*` : rien de secret n'est envoyé au navigateur (`scripts/verifier-fuites.mjs`
fait échouer le build sinon).

Emails (sans `RESEND_API_KEY`, les emails sont seulement écrits dans le journal du serveur, jamais envoyés) :

| Nom | Contenu |
|---|---|
| `RESEND_API_KEY` | clé Resend **limitée au domaine** `send.formenu.fr` (voir §4). |
| `EMAIL_FROM_ADDRESS` | `ne-pas-repondre@send.formenu.fr` (valeur par défaut). |

Stockage des images (**obligatoire en production**) : le seed (§5) envoie les médias du restaurant de démo depuis la
machine de l'opérateur. Sans S3, ils resteraient sur le disque de cette machine et répondraient 500 sur la carte et
`/demo`. Le disque local (`/data`) ne sert qu'au développement et aux tests.

| Nom | Contenu |
|---|---|
| `S3_BUCKET` | `formenu-v2-media` : bucket R2 **privé** (les photos de profil passent par le contrôle d'accès de Payload). |
| `S3_ENDPOINT` | `https://<id du compte>.r2.cloudflarestorage.com` (compte Cloudflare « Forhives »). |
| `S3_REGION` | `auto`. |
| `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` | jeton R2 limité à ce bucket. |

Réglages (facultatifs) :

| Nom | Contenu |
|---|---|
| `FORMENU_ENTETE_IP` | entête qui porte l'IP du client : `x-real-ip` (Traefik, par défaut) ou `cf-connecting-ip` (proxy Cloudflare). |
| `FORMENU_LIMITE_INSCRIPTION` | `max/secondes`, par IP (défaut `5/60`). Aussi : `FORMENU_LIMITE_INSCRIPTION_HEURE` (`20/3600`), `FORMENU_LIMITE_MOT_DE_PASSE_OUBLIE` (`5/60`), `FORMENU_LIMITE_MOT_DE_PASSE_OUBLIE_EMAIL` (`3/3600`, par adresse), `FORMENU_LIMITE_REINITIALISATION` (`10/60`), `FORMENU_LIMITE_VERIFICATION` (`10/60`), `FORMENU_LIMITE_CONNEXION` (`10/60`). |

Les secrets se posent sans les afficher, valeurs par l'entrée standard (outil `coolify-envs-bulk` d'Andy).

Variables de développement et de test, **à ne jamais poser en production** : `FORMENU_DB_PUSH`, `FORMENU_BOITE_EMAILS`
(copie de chaque email dans un fichier, pour les tests de bout en bout), `FORMENU_FICHIERS` (déjà réglé dans l'image),
`FORMENU_SUPERADMIN_*`, `FORMENU_DEMO_*`, `FORMENU_E2E_*` (comptes du seed et des tests).

## 4. Services créés le 03/11/2026 et pose des variables

### Stockage R2 (fait)

- Bucket `formenu-v2-media`, compte Cloudflare « Forhives », emplacement Europe de l'Ouest (WEUR). Il est **privé** :
  l'accès public `r2.dev` est coupé et aucun domaine n'y est branché. Une requête anonyme sur le point d'accès est
  refusée. Les fichiers ne sont servis que par `/api/media/file/…` et `/api/avatars/file/…`, avec le contrôle d'accès
  de Payload.
- Jeton d'API Cloudflare « formenu-v2 R2 formenu-v2-media (S3, lecture/écriture) » : il donne la lecture et l'écriture
  des objets de **ce bucket seulement**. Un essai sur l'ancien bucket `formenu` (v1) répond AccessDenied.
- Les quatre valeurs sont dans le trousseau d'Andy (`app formenu key r2-bucket`, `r2-endpoint`, `r2-access-key-id`,
  `r2-secret-access-key`). Le profil `with-secret formenu` les expose sous leurs noms `S3_*`, avec `S3_REGION=auto`.

En local, sans écrire de secret dans un fichier :

```bash
with-secret formenu -- npm run dev          # l'app locale lit et écrit les médias dans R2
```

**Attention : `with-secret formenu` donne accès au bucket de la production.** Les clés des objets sont déterministes
(`media/<empreinte>-<taille>.png`), donc le seed local et le seed de production écrivent les mêmes objets. Une
suppression faite en local supprime aussi le fichier de la production : supprimer un média dans l'admin locale, ou
relancer le seed, qui vide les médias de la démo avant de les recréer. Après la mise en ligne, ne lancer
l'app locale avec ce profil qu'en lecture. Le développement courant se fait sans le profil (`npm run dev`, disque
local) ou avec un bucket de développement à part. Le seed `--production` local du 03/11 (base `formenu_r2`, 25 médias
servis en 200) a été lancé **avant** la mise en ligne, seulement pour vérifier le parcours.

### Emails Resend : bloqué, en attente d'Andy

Le 03/11, la création du domaine `send.formenu.fr` a été refusée : *You have reached the domain limit of your plan*.
Le compte Resend a déjà trois domaines vérifiés (`andy-cinquin.com`, `send.my-makeup.fr`, `send.orlane-cinquin.fr`).
Il faut soit passer à une offre supérieure, soit libérer un domaine. Ensuite, il reste environ 5 minutes de travail :

1. `resend-api POST /domains '{"name":"send.formenu.fr","region":"eu-west-1"}'`.
2. Dans la zone Cloudflare `formenu.fr`, ajouter **en « DNS only »** les enregistrements renvoyés par Resend : le TXT
   DKIM `resend._domainkey.send`, puis le MX et le TXT SPF de `send.send`. Ne toucher ni aux MX OVH ni au SPF de la
   racine.
3. `resend-api POST /domains/<id>/verify`, puis attendre l'état `verified`.
4. Créer une clé `sending_access` limitée au `domain_id` de `send.formenu.fr`. La ranger dans le trousseau sans
   l'afficher, avec `secret-tool store --label="ForMenu Resend envoi" app formenu key resend-send` (valeur par l'entrée
   standard). `with-secret formenu` la prend alors en `RESEND_API_KEY`.
5. Tester en local avec `with-secret formenu -- npm run dev` : inscription, lien de confirmation, mot de passe oublié.
   Utiliser `delivered@resend.dev` et une boîte à soi.

Déjà en place : le DMARC `_dmarc.formenu.fr` (`v=DMARC1; p=none; rua=mailto:contact@formenu.fr`, « DNS only »), à
passer en `p=quarantine` une fois les envois vérifiés. Les emails partent de `ForMenu <ne-pas-repondre@send.formenu.fr>`
(`defaultFromName` et `EMAIL_FROM_ADDRESS` dans `src/payload.config.ts`). L'app ne pose pas de `reply-to`.

### Poser les variables dans Coolify sans les afficher

Une fois l'application v2 créée dans Coolify (son uuid : `coolify-api GET /applications | jq '.[] | {uuid,name}'`) :

```bash
with-secret formenu -- bash -c '
  jq -nc --arg b "$S3_BUCKET" --arg e "$S3_ENDPOINT" --arg i "$S3_ACCESS_KEY_ID" --arg s "$S3_SECRET_ACCESS_KEY" \
    "{data:[{key:\"S3_BUCKET\",value:\$b,is_preview:false},{key:\"S3_ENDPOINT\",value:\$e,is_preview:false},
            {key:\"S3_REGION\",value:\"auto\",is_preview:false},
            {key:\"S3_ACCESS_KEY_ID\",value:\$i,is_preview:false},{key:\"S3_SECRET_ACCESS_KEY\",value:\$s,is_preview:false}]}" \
  | coolify-envs-bulk "$1"' _ <uuid>

# après le déblocage de Resend (clé rangée dans le trousseau, étape 4 ci-dessus)
with-secret formenu -- bash -c '
  jq -nc --arg k "$RESEND_API_KEY" "{data:[{key:\"RESEND_API_KEY\",value:\$k,is_preview:false},
    {key:\"EMAIL_FROM_ADDRESS\",value:\"ne-pas-repondre@send.formenu.fr\",is_preview:false}]}" \
  | coolify-envs-bulk "$1"' _ <uuid>
```

`PAYLOAD_SECRET` et `POSTGRES_PASSWORD` se génèrent de la même façon, sans passer par l'écran :
`openssl rand -hex 32 | jq -Rc '{data:[{key:"PAYLOAD_SECRET",value:.,is_preview:false}]}' | coolify-envs-bulk <uuid>`.
Les autres variables du §3 ne sont pas secrètes.

### Ce qui reste à Andy

1. Débloquer Resend (offre ou domaine libéré), puis laisser l'agent finir les étapes 1 à 5 ci-dessus.
2. Créer l'application v2 dans Coolify (§1). Aucune n'existe encore.
3. Poser les variables du §3 avec les commandes ci-dessus.
4. Déployer, puis lancer le seed de production (§5) avec `with-secret formenu` et un tunnel vers la base.
5. Brancher les domaines (§2), et basculer `formenu.fr` et `app.formenu.fr` depuis les anciennes applications.

## 5. Premier lancement

Les routes de compte de Payload (`first-register`, `forgot-password`, `reset-password`, `verify` sous `/api/users`,
et `/cms/create-first-user`) sont fermées dans la collection `Users` elle-même (routes remplacées par des 404, garde
`beforeOperation`), chemins encodés compris (`/api/users/%66irst-register`). Le proxy n'est qu'un renfort. Le
super-admin ne vient donc que du seed. Lancer le seed **avant** de brancher les domaines publics.

1. Déployer : les migrations créent le schéma.
2. Créer le super-admin et le restaurant de démonstration : depuis une machine qui atteint la base (tunnel), avec
   dans l'environnement `DATABASE_URL`, les **mêmes `S3_*` que l'application**, `FORMENU_SUPERADMIN_*` et
   `FORMENU_DEMO_*`, lancer `FORMENU_DB_PUSH=0 npm run seed -- --production`. `--production` refuse de tourner sans
   S3, sans super-admin ou sans `FORMENU_DB_PUSH=0`. Le seed garde les numéros de catégorie des QR codes imprimés.
   Le relancer plus tard (pour rafraîchir la démo) ne touche qu'au restaurant de démo : les types de plat et les
   médias communs sont mis à jour sans être supprimés, et les comptes rattachés à la démo le restent.
3. Vérifier : `https://formenu.fr/`, `/demo`, `https://app.formenu.fr/les-pieds-dans-l-eau/10`, `/admin/connexion`,
   `/cms` (super-admin seulement).

## 6. Retour arrière

Les anciennes applications (carte, admin, vitrine, Strapi) et leur base ne sont ni modifiées ni supprimées par la
v2. Revenir en arrière = rebrancher les domaines sur les anciennes applications dans Coolify. Les inscriptions faites
sur la v2 entre-temps restent dans la base Payload.

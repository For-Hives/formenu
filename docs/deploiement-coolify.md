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
  (§3, §4) : le volume `formenu-fichiers` ne sert que de repli et ne reçoit pas les médias du seed. Le service
  `sauvegarde` envoie chaque nuit une copie de la base dans le bucket R2 `formenu-db-backup`, une fois ses variables
  posées (§7). Le service `copie-photos` recopie chaque nuit les photos dans le bucket R2 `formenu-v2-media-backup`
  (§8).
- **Application Dockerfile + base Postgres Coolify** : application « Dockerfile » sur ce dépôt (port 3000) et une base
  Postgres 16 créée à part dans Coolify (`formenu-payload`). `DATABASE_URL` reprend alors l'URL interne de cette base.
  Monter un volume persistant sur `/data`. Les quatre variables S3 (`S3_BUCKET`, `S3_ENDPOINT`, `S3_ACCESS_KEY_ID`,
  `S3_SECRET_ACCESS_KEY`) y sont obligatoires aussi, comme dans le compose, qui refuse de démarrer sans elles.

Au démarrage, le conteneur applique les migrations Payload (`src/migrations`, `FORMENU_MIGRER_AU_DEMARRAGE=1` dans
l'image) puis sert sur le port 3000. Le contrôle de santé (`HEALTHCHECK` du Dockerfile, lancé par `node` : l'image
n'a ni curl ni wget) interroge `/admin/connexion`, qui initialise Payload : c'est lui qui lance les migrations au
démarrage, avant le service `seed`. `GET /api/health` répond 200 sans toucher à la base ni passer par le proxy :
c'est l'adresse à donner à une surveillance externe. Avec un compose, Coolify remplace les conteneurs
sans garder l'ancien : c'est la CI (image construite, démarrée et testée sur chaque PR) qui arrête une version cassée.

## 2. Domaines

| Domaine | Rôle |
|---|---|
| `formenu.fr` | vitrine, `/demo`, `/blog`, admin des restaurateurs (`/admin`), `/cms` (super-admin) |
| `www.formenu.fr` | redirection vers `formenu.fr` (règle Traefik ou Cloudflare) |
| `app.formenu.fr` | carte publique : `app.formenu.fr/<slug>/<id de catégorie>` (QR codes imprimés, inchangés) |

Les trois noms pointent sur la même application. `CARTE_HOSTS` dit lesquels servent la carte. Pour une préproduction,
utiliser `beta.formenu.fr` et `app-beta.formenu.fr` avec les mêmes variables adaptées.

Derrière le proxy Cloudflare : choisir le mode SSL **Full (strict)**, pas « Flexible » (Traefik redirigerait en boucle
vers HTTPS).

`FORMENU_ENTETE_IP` reste à `x-real-ip` (valeur par défaut) tant que `formenu.fr` arrive en direct sur le serveur :
`cf-connecting-ip` y serait fourni par le visiteur, qui contournerait toutes les limites de tentatives. Ne passer à
`cf-connecting-ip` que si **tous** les domaines passent par Cloudflare **et** que le serveur refuse les accès directs.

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
| `FORMENU_INDEXABLE` | `1` en production seulement : robots.txt ouvert et sitemap.xml (`src/app/robots.ts`, `src/app/sitemap.ts`). Absente ou `0` (préproduction) : `Disallow: /` et `X-Robots-Tag: noindex` sur toutes les réponses. Lue au démarrage. |

Figées au **build** (arguments de construction, à cocher « Build Variable » dans Coolify si l'option existe) :

| Nom | Contenu |
|---|---|
| `NEXT_PUBLIC_URL` | `https://app.formenu.fr` (bouton de langue de la carte). |
| `NEXT_PUBLIC_URL_ALT` | `https://app.formenu.fr`. |
| `NEXT_PUBLIC_GTM_ID` | facultative, vide par défaut : identifiant Google Tag Manager de la vitrine (`GTM-…`). Vide, aucun script Google n'est chargé. Pas de bandeau de consentement : ne la poser qu'en connaissance de cause. |

Aucune autre variable `NEXT_PUBLIC_*` : rien de secret n'est envoyé au navigateur (`scripts/verifier-fuites.mjs`
fait échouer le build sinon).

Emails (sans `RESEND_API_KEY`, les emails sont seulement écrits dans le journal du serveur, jamais envoyés) :

| Nom | Contenu |
|---|---|
| `RESEND_API_KEY` | clé Resend **limitée au domaine** `andy-cinquin.com` (voir §4). |
| `EMAIL_FROM_ADDRESS` | `no-reply@andy-cinquin.com` (valeur par défaut). |

Stockage des images (**obligatoire en production**) : le seed (§5) envoie les médias du restaurant de démo depuis la
machine de l'opérateur. Sans S3, ils resteraient sur le disque de cette machine et répondraient 500 sur la carte et
`/demo`. Le disque local (`/data`) ne sert qu'au développement et aux tests.

| Nom | Contenu |
|---|---|
| `S3_BUCKET` | `formenu-v2-media` : bucket R2 **privé** (les photos de profil passent par le contrôle d'accès de Payload). |
| `S3_ENDPOINT` | `https://<id du compte>.r2.cloudflarestorage.com` (compte Cloudflare « Forhives »). |
| `S3_REGION` | `auto`. |
| `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` | jeton R2 limité à ce bucket. |

Sauvegardes de la base (compose seulement) : `FORMENU_SAUVEGARDE_S3_BUCKET`, `FORMENU_SAUVEGARDE_S3_ENDPOINT`,
`FORMENU_SAUVEGARDE_S3_ACCESS_KEY_ID`, `FORMENU_SAUVEGARDE_S3_SECRET_ACCESS_KEY`, voir §7. Sans elles, aucune sauvegarde.

Copie des photos (compose seulement) : `FORMENU_COPIE_PHOTOS_BUCKET`, `FORMENU_COPIE_PHOTOS_ACCESS_KEY_ID`,
`FORMENU_COPIE_PHOTOS_SECRET_ACCESS_KEY`, voir §8. Sans elles, aucune copie.

Réglages (facultatifs) :

| Nom | Contenu |
|---|---|
| `FORMENU_ENTETE_IP` | entête qui porte l'IP du client : `x-real-ip` (Traefik, par défaut). `cf-connecting-ip` seulement si tous les domaines passent par Cloudflare et que le serveur refuse les accès directs (§2). |
| `FORMENU_LIMITE_INSCRIPTION` | `max/secondes`, par IP (défaut `5/60`). Aussi : `FORMENU_LIMITE_INSCRIPTION_HEURE` (`20/3600`), `FORMENU_LIMITE_MOT_DE_PASSE_OUBLIE` (`5/60`), `FORMENU_LIMITE_MOT_DE_PASSE_OUBLIE_EMAIL` (`3/3600`, par adresse), `FORMENU_LIMITE_REINITIALISATION` (`10/60`), `FORMENU_LIMITE_VERIFICATION` (`10/60`), `FORMENU_LIMITE_CONNEXION` (`10/60`). Changement d'adresse email depuis le profil : `FORMENU_LIMITE_CHANGEMENT_EMAIL` (`5/3600`, emails envoyés par compte, demande et renvoi), `FORMENU_LIMITE_CHANGEMENT_EMAIL_ADRESSE` (`3/3600`, par nouvelle adresse), `FORMENU_LIMITE_CONFIRMATION_EMAIL` (`10/60`, par IP, page `/admin/confirmer-email`). |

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

### Emails Resend : envoi depuis andy-cinquin.com

Le 03/11, la création du domaine `send.formenu.fr` a été refusée : *You have reached the domain limit of your plan*
(trois domaines vérifiés : `andy-cinquin.com`, `send.my-makeup.fr`, `send.orlane-cinquin.fr`). Le 04/11, Andy a choisi
d'envoyer depuis `andy-cinquin.com`, déjà vérifié (SPF, DKIM et DMARC en place) :

- les emails partent de `ForMenu <no-reply@andy-cinquin.com>` (`defaultFromName` et `EMAIL_FROM_ADDRESS` dans
  `src/payload.config.ts`) ; l'app ne pose pas de `reply-to` ;
- la clé d'envoi « formenu v2 (andy-cinquin.com) » est limitée à ce domaine. Elle est dans le trousseau
  (`app formenu key resend-send`), et `with-secret formenu` la prend en `RESEND_API_KEY` ;
- tester en local avec `with-secret formenu -- npm run dev` : inscription, lien de confirmation, mot de passe oublié,
  changement d'adresse depuis `/admin/profil`. Utiliser `delivered@resend.dev` et une boîte à soi.

Changement d'adresse email (`/admin/profil`, 05/11/2026) : la demande exige le mot de passe actuel (essais comptés
avec la règle `FORMENU_LIMITE_CONNEXION`, par compte). La nouvelle adresse reçoit « Confirmez votre nouvelle adresse » (lien vers
`/admin/confirmer-email?token=…`, valable 24 heures, à usage unique) et l'ancienne un avertissement. L'adresse du
compte ne change qu'au clic sur le bouton de cette page ; les sessions ouvertes ailleurs sont alors fermées, et un
lien « mot de passe oublié » encore valable ne sert plus. Aucune variable à poser : mêmes `RESEND_API_KEY`, `EMAIL_FROM_ADDRESS` et `SERVER_URL`.

Si un jour `send.formenu.fr` devient possible (offre supérieure ou domaine libéré) : créer le domaine en `eu-west-1`,
poser ses enregistrements en « DNS only » dans la zone `formenu.fr` sans toucher aux MX OVH ni au SPF de la racine, le
vérifier, créer une clé limitée à ce domaine, puis changer `EMAIL_FROM_ADDRESS`. Le DMARC `_dmarc.formenu.fr`
(`p=none`) est déjà posé.

### Poser les variables dans Coolify sans les afficher

Une fois l'application v2 créée dans Coolify (son uuid : `coolify-api GET /applications | jq '.[] | {uuid,name}'`) :

```bash
with-secret formenu -- bash -c '
  jq -nc --arg b "$S3_BUCKET" --arg e "$S3_ENDPOINT" --arg i "$S3_ACCESS_KEY_ID" --arg s "$S3_SECRET_ACCESS_KEY" \
    "{data:[{key:\"S3_BUCKET\",value:\$b,is_preview:false},{key:\"S3_ENDPOINT\",value:\$e,is_preview:false},
            {key:\"S3_REGION\",value:\"auto\",is_preview:false},
            {key:\"S3_ACCESS_KEY_ID\",value:\$i,is_preview:false},{key:\"S3_SECRET_ACCESS_KEY\",value:\$s,is_preview:false}]}" \
  | coolify-envs-bulk "$1"' _ <uuid>

# clé Resend (trousseau, voir « Emails Resend » ci-dessus)
with-secret formenu -- bash -c '
  jq -nc --arg k "$RESEND_API_KEY" "{data:[{key:\"RESEND_API_KEY\",value:\$k,is_preview:false},
    {key:\"EMAIL_FROM_ADDRESS\",value:\"no-reply@andy-cinquin.com\",is_preview:false}]}" \
  | coolify-envs-bulk "$1"' _ <uuid>
```

`PAYLOAD_SECRET` et `POSTGRES_PASSWORD` se génèrent de la même façon, sans passer par l'écran :
`openssl rand -hex 32 | jq -Rc '{data:[{key:"PAYLOAD_SECRET",value:.,is_preview:false}]}' | coolify-envs-bulk <uuid>`.
Les autres variables du §3 ne sont pas secrètes.

### Application créée le 04/11/2026

- Ressource « formenu-v2 » (uuid `0gxphvoi0cvef1owcnao7nmd`), projet ForHives, environnement production, serveur nexus,
  Docker Compose sur la branche `v2`.
- Domaines de préproduction : `beta.formenu.fr` et `app-beta.formenu.fr` (joker `*.formenu.fr` non proxifié, aucun
  enregistrement DNS ajouté). `SERVER_URL`, `CARTE_HOSTS`, `FORMENU_URL_CARTE`, `FORMENU_ORIGINES` et
  `NEXT_PUBLIC_URL(_ALT)` pointent sur ces deux noms.
- Secrets générés sans passer par l'écran ; ceux qu'il faut relire sont dans le trousseau : `app formenu key
  v2-postgres-password`, `v2-superadmin-password` (compte `andyquatorze@gmail.com`), `v2-demo-password` (compte
  `demo@formenu.fr`).

Reste : basculer `formenu.fr`, `www.formenu.fr` et `app.formenu.fr` depuis les anciennes applications (§2, §6), après
les essais sur la préproduction. Au moment de la bascule, remettre les variables du §3 sur les domaines définitifs et
redéployer (`NEXT_PUBLIC_URL` est figée au build).

## 5. Premier lancement

Les routes de compte de Payload (`first-register`, `forgot-password`, `reset-password`, `verify` sous `/api/users`,
et `/cms/create-first-user`) sont fermées dans la collection `Users` elle-même (routes remplacées par des 404, garde
`beforeOperation`), chemins encodés compris (`/api/users/%66irst-register`). Le proxy n'est qu'un renfort. Le
super-admin ne vient donc que du seed. Lancer le seed **avant** de brancher les domaines publics.

1. Déployer : les migrations créent le schéma.
2. Créer le super-admin et le restaurant de démonstration. Avec le compose, le service `seed` s'en charge sans ouvrir
   la base : poser `FORMENU_SUPERADMIN_*`, `FORMENU_DEMO_*` et `FORMENU_SEED=1`, déployer ; il attend que l'app soit en
   bonne santé, lance `npm run seed -- --production` dans le réseau du compose, puis s'arrête. Repasser `FORMENU_SEED`
   à `0` ensuite pour ne pas recharger la démo à chaque déploiement, et retirer `FORMENU_SUPERADMIN_PASSWORD` et
   `FORMENU_DEMO_PASSWORD` des variables (ils ne servent qu'à la création ; les remettre le temps d'un seed).
   Le seed ne pose le mot de passe d'un compte qu'à sa création : relancé, il ne touche plus au mot de passe du
   super-admin ni à celui du compte de démo (changé depuis dans `/cms` ou par « mot de passe oublié », il reste
   changé). Pour le remettre exprès à la valeur des variables : `FORMENU_SEED_REINITIALISER_MOTS_DE_PASSE=1` le temps
   d'un déploiement (ou `npm run seed -- --production --reinitialiser-mots-de-passe`), puis revenir à `0`. Sans le compose : depuis une machine qui atteint
   la base (tunnel), avec dans l'environnement `DATABASE_URL`, les **mêmes `S3_*` que l'application**,
   `FORMENU_SUPERADMIN_*` et `FORMENU_DEMO_*`, lancer `FORMENU_DB_PUSH=0 npm run seed -- --production`. `--production` refuse de tourner sans
   S3, sans super-admin ou sans `FORMENU_DB_PUSH=0`. Le seed garde les numéros de catégorie des QR codes imprimés.
   Le relancer plus tard (pour rafraîchir la démo) ne touche qu'au restaurant de démo : les types de plat et les
   médias communs sont mis à jour sans être supprimés, et les comptes rattachés à la démo le restent.
3. Vérifier : `https://formenu.fr/`, `/demo`, `https://app.formenu.fr/le-cormoran-bleu/10`, `/admin/connexion`,
   `/cms` (super-admin seulement).
4. Base déjà semée avec l'ancien restaurant de démo (slug `les-pieds-dans-l-eau`, cas de beta.formenu.fr) : relancer
   le seed ponctuel **juste après** le déploiement de la version qui le renomme « Le Cormoran Bleu », avant toute
   modification du restaurant de démo dans `/admin`. L'ancien slug y est réservé et redirigé vers
   `le-cormoran-bleu` : tant que le seed n'est pas repassé, l'enregistrement du restaurant 1 échoue et la redirection
   mène à une 404. Le seed corrige le slug lui-même (vérifié sur une base locale qui portait encore l'ancien).
5. Plus généralement, relancer le seed ponctuel après tout déploiement qui change `seed/demo/donnees.json` : la base
   n'en profite qu'à ce moment-là. Par exemple, la version du 04/11/2026 rattache à une catégorie les 5 plats de la
   démo qui n'en avaient pas (sinon absents de la carte publique) et corrige leurs régimes.

## 6. Retour arrière

Les anciennes applications (carte, admin, vitrine, Strapi) et leur base ne sont ni modifiées ni supprimées par la
v2. Revenir en arrière = rebrancher les domaines sur les anciennes applications dans Coolify. Les inscriptions faites
sur la v2 entre-temps restent dans la base Payload.

Annuler une mise à jour cassée (montée de version de Renovate, par exemple) :

1. Annuler son commit par une PR (`git revert <commit>`, ou le bouton « Revert » de la PR fusionnée), laisser la CI
   passer, puis fusionner.
2. Vérifier que Coolify redéploie bien ce commit (sinon, lancer le déploiement), puis ouvrir la vitrine, `/admin`,
   `/cms` et une carte.
3. Renovate repropose la même version, fusionnée seule si la CI passe : la bloquer dans `renovate.json`
   (`allowedVersions` sur ce paquet), dans la même PR d'annulation.
4. Une migration de base déjà appliquée ne s'annule pas toute seule : l'ancien code tourne alors sur le nouveau schéma.
   Lire la migration avant d'annuler ; si elle a retiré ou renommé une colonne, il faut une migration inverse ou une
   restauration de la sauvegarde (§7).

## 7. Sauvegardes de la base

Les sauvegardes planifiées de Coolify ne visent que les bases créées à part dans Coolify, pas le service `db` du
compose. Le service `sauvegarde` du compose s'en charge : image `eeshugerman/postgres-backup-s3:16`, épinglée par
empreinte (`pg_dump` 16, `aws-cli`, `go-cron`). Chaque nuit, il fait un `pg_dump --format=custom` de la base, l'envoie
dans un bucket R2 sous `postgres/formenu_<horodatage UTC>.dump`, puis supprime les sauvegardes de plus de 30 jours.

Sans les quatre variables S3 ci-dessous, le service ne fait rien : il écrit `sauvegarde inactive : poser …` dans son
journal et reste démarré, sans redémarrer en boucle ni bloquer le déploiement.

### Bucket attendu

- Bucket R2 **privé** `formenu-db-backup`, compte « Forhives », comme les autres projets (`<projet>-db-backup`).
- Jeton R2 propre à ce bucket, en **lecture et écriture** (la rétention supprime les vieux fichiers). Le jeton des
  médias est limité à `formenu-v2-media` et serait refusé (AccessDenied).

### Variables (noms seulement)

| Nom | Contenu |
|---|---|
| `FORMENU_SAUVEGARDE_S3_BUCKET` | `formenu-db-backup`. |
| `FORMENU_SAUVEGARDE_S3_ENDPOINT` | `https://<id du compte>.r2.cloudflarestorage.com` (même point d'accès que `S3_ENDPOINT`). |
| `FORMENU_SAUVEGARDE_S3_ACCESS_KEY_ID`, `FORMENU_SAUVEGARDE_S3_SECRET_ACCESS_KEY` | jeton R2 limité à `formenu-db-backup`. |
| `FORMENU_SAUVEGARDE_S3_REGION` | facultative, `auto` par défaut (R2). |
| `FORMENU_SAUVEGARDE_S3_PREFIX` | facultative, `postgres` par défaut (dossier dans le bucket). |
| `FORMENU_SAUVEGARDE_PLANNING` | facultative, `0 30 2 * * *` par défaut. Six champs, **secondes en tête**, en heure **UTC** (l'image n'a pas les fuseaux horaires) : 02:30 UTC = 03:30 à Paris l'hiver, 04:30 l'été. |
| `FORMENU_SAUVEGARDE_JOURS` | facultative, `30` par défaut : rétention en jours. |
| `FORMENU_SAUVEGARDE_AU_DEMARRAGE` | `1` : une sauvegarde tout de suite au démarrage du service, pour vérifier. Remettre `0` (ou supprimer) après le premier contrôle, sinon chaque déploiement ajoute une sauvegarde. |

La base, l'utilisateur et le mot de passe viennent des mêmes `POSTGRES_*` que `db`.

Premier contrôle : poser les variables avec `FORMENU_SAUVEGARDE_AU_DEMARRAGE=1`, déployer, lire le journal du service
`sauvegarde` dans Coolify (`upload: ./db.dump to s3://formenu-db-backup/postgres/formenu_….dump` puis
`Backup complete.`), vérifier le fichier dans le bucket, puis repasser la variable à `0`.

Sauvegarde ponctuelle à tout moment (terminal Coolify du conteneur `sauvegarde`) : `cd / && sh backup.sh`.

### Restaurer

Pas d'accès SSH : tout se fait dans le **terminal Coolify du conteneur `sauvegarde`**. La restauration lance
`pg_restore --clean --if-exists` : elle **supprime puis recrée** tous les objets de la base visée.

1. Lister les sauvegardes :

   ```sh
   cd / && . ./env.sh && aws $aws_args s3 ls "s3://$S3_BUCKET/$S3_PREFIX/"
   ```

2. Arrêter le service `formenu` dans Coolify (pour qu'aucune écriture ne se mêle à la restauration).
3. Restaurer la plus récente, ou une sauvegarde précise par son horodatage (la partie après `formenu_`, sans
   `.dump`) :

   ```sh
   cd / && sh restore.sh                        # la plus récente
   cd / && sh restore.sh 2026-11-05T02:30:00    # postgres/formenu_2026-11-05T02:30:00.dump
   ```

   Le script ne s'arrête pas à la première erreur : relire le journal jusqu'à `Restore complete.` et vérifier qu'aucune
   ligne `pg_restore: error` n'apparaît.
4. Redémarrer `formenu`. Au démarrage, les migrations Payload complètent le schéma si la sauvegarde est plus ancienne
   que la version déployée.

Plus prudent, avant de toucher à la base de production : restaurer dans une base de travail vide pour vérifier le
fichier. Le nom de la base sert à retrouver le fichier (`formenu_…`), donc la base de travail doit aussi s'appeler
`formenu`, avec le même utilisateur et le même mot de passe que `db` (le script reprend les `POSTGRES_*` du
service) : lancer un Postgres 16 vide joignable depuis le conteneur, puis
`cd / && POSTGRES_HOST=<hôte de la base vide> sh restore.sh`.

Restaurer sur une autre machine, à partir du fichier téléchargé : `pg_restore --clean --if-exists --no-owner -d
<url de la base> formenu_<horodatage>.dump` (client `pg_restore` 16 ou plus récent).

Essai local du 05/11/2026 (copie du compose, projet Docker dédié, S3 local Garage) : base remplie avec le schéma et
les données de la base de développement (21 tables), sauvegarde au démarrage puis par le planning, `restore.sh` dans
une base vide : 21 tables, mêmes nombres de lignes (catégories, utilisateurs, médias, migrations), rétention vérifiée
(rien ne part à 30 jours, tout part à -1 jour), mode inactif vérifié.

Mise à jour de l'image : l'image date de janvier 2024 (`pg_dump` 16.1), ce qui convient à tout serveur 16.x. Le jour
où `db` passe en Postgres 17, passer `sauvegarde` au tag `17` en même temps (un `pg_dump` 16 refuse un serveur 17).

## 8. Copie des photos

Les photos (cartes, plats, profils) vivent dans le bucket R2 `formenu-v2-media` (`S3_BUCKET`), pas dans la base : la
sauvegarde du §7 ne les contient pas. Le service `copie-photos` du compose (image `rclone/rclone:1.76.0`, épinglée par
empreinte) les recopie chaque nuit dans un bucket R2 à part :

- `rclone sync` de `formenu-v2-media` vers `formenu-v2-media-backup/courant/` : `courant/` est le miroir du bucket.
- Un fichier supprimé ou remplacé dans `formenu-v2-media` n'est pas perdu : `--backup-dir` le range dans
  `remplaces/<horodatage UTC>/`, gardé 30 jours puis effacé. Vider le bucket des médias (erreur, jeton volé) ne vide
  donc pas la copie : tout passe dans `remplaces/` et reste récupérable 30 jours.
- Si la source paraît vide (bucket vidé, identifiants refusés), la copie ne tourne pas et le journal écrit
  `ÉCHEC : source … vide ou illisible`.

Sans ses trois variables, le service ne fait rien : il écrit `copie des photos inactive : poser …` dans son journal et
reste démarré.

### Bucket et jeton

- Bucket R2 **privé** `formenu-v2-media-backup`, compte « Forhives », Europe de l'Ouest (WEUR), créé le 08/12/2026.
- Jeton Cloudflare « formenu-v2 R2 copie photos (lecture formenu-v2-media, écriture formenu-v2-media-backup) » :
  **lecture seule** sur les médias, lecture et écriture sur la copie. La copie ne peut donc jamais abîmer les médias.
  Clés rangées dans Vaultwarden sous `app/formenu/r2-copie-photos-access-key-id` et
  `app/formenu/r2-copie-photos-secret-access-key`.

### Variables (noms seulement)

| Nom | Contenu |
|---|---|
| `FORMENU_COPIE_PHOTOS_BUCKET` | `formenu-v2-media-backup`. |
| `FORMENU_COPIE_PHOTOS_ACCESS_KEY_ID`, `FORMENU_COPIE_PHOTOS_SECRET_ACCESS_KEY` | le jeton ci-dessus. |
| `FORMENU_COPIE_PHOTOS_HEURE` | facultative, `03:00` par défaut : heure **UTC** (`HH:MM`), soit 04:00 à Paris l'hiver, 05:00 l'été, après la sauvegarde de la base. |
| `FORMENU_COPIE_PHOTOS_JOURS` | facultative, `30` par défaut : durée de conservation des fichiers remplacés ou supprimés. |
| `FORMENU_COPIE_PHOTOS_AU_DEMARRAGE` | `1` : une copie tout de suite au démarrage du service, pour vérifier. Remettre `0` ensuite. |

La source (`S3_BUCKET`) et le point d'accès (`S3_ENDPOINT`) sont ceux de l'application.

Premier contrôle : poser les variables avec `FORMENU_COPIE_PHOTOS_AU_DEMARRAGE=1`, déployer, lire le journal du service
`copie-photos` (`copie de N fichiers …` puis `copie terminée`), comparer le nombre de fichiers des deux buckets, puis
repasser la variable à `0`.

### Restaurer des photos

Dans le terminal Coolify du conteneur `copie-photos` (la configuration `r2:` vient des variables du service). Le jeton
n'a que la lecture sur `formenu-v2-media` : pour y réécrire, lancer la commande avec le jeton des médias
(`RCLONE_CONFIG_R2_ACCESS_KEY_ID=… RCLONE_CONFIG_R2_SECRET_ACCESS_KEY=… rclone …`), ou depuis un poste avec rclone.

```sh
rclone lsf "r2:$FORMENU_CIBLE/remplaces/"                                    # copies datées des fichiers remplacés
rclone copy "r2:$FORMENU_CIBLE/courant" "r2:$FORMENU_SOURCE"                 # tout remettre (n'efface rien)
rclone copy "r2:$FORMENU_CIBLE/remplaces/<horodatage>" "r2:$FORMENU_SOURCE"  # une version d'avant
```

Essai local du 08/12/2026 (rclone `serve s3` comme S3 local, service tiré du compose par `extends`) : mode inactif,
refus sur source vide, copie de trois fichiers, puis un fichier supprimé et un modifié dans la source (le miroir suit,
les deux anciennes versions sont dans `remplaces/`), et copie déclenchée par le planning à l'heure demandée.

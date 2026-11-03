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
  (§3) : le volume `formenu-fichiers` ne sert que de repli et ne reçoit pas les médias du seed.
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
| `S3_BUCKET` | bucket R2 **privé** (les photos de profil passent par le contrôle d'accès de Payload). |
| `S3_ENDPOINT` | point d'accès S3 du compte R2. |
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

## 4. Domaine d'envoi des emails : `send.formenu.fr` (Resend)

Les emails (confirmation de l'adresse, mot de passe oublié) partent de `ne-pas-repondre@send.formenu.fr`. Un
sous-domaine dédié protège la réputation de `formenu.fr` et laisse ses MX (`contact@formenu.fr`) intacts.

1. Dans Resend, créer le domaine `send.formenu.fr`, région `eu-west-1`.
2. Dans la zone Cloudflare `formenu.fr`, ajouter **en « DNS only »** (nuage gris) les enregistrements que Resend affiche :
   le TXT DKIM (`resend._domainkey.send`), le MX et le TXT SPF du sous-domaine de retour (`send.send`). Ne toucher ni
   aux MX ni au SPF de la racine.
3. Ajouter un DMARC s'il n'existe pas : TXT `_dmarc.formenu.fr`, par exemple `v=DMARC1; p=none; rua=mailto:contact@formenu.fr`
   pour commencer, puis `p=quarantine` une fois les envois vérifiés.
4. Lancer la vérification dans Resend et attendre l'état « verified ».
5. Créer une clé d'envoi **limitée au domaine** `send.formenu.fr` et la poser directement dans Coolify
   (`RESEND_API_KEY`), sans l'afficher.
6. Redéployer, puis tester : une inscription avec une boîte à soi, le lien de confirmation, la connexion, le mot de
   passe oublié.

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

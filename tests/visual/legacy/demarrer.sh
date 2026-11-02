#!/usr/bin/env bash
# Rejeu local des anciennes applications ForMenu (référence L1). Tout écoute sur 127.0.0.1.
#   Postgres 16 (docker formenu-l1-db)  :5562   copie restaurée du dump de prod
#   Strapi 4.26 api-formenu@main         :1347   (a62e001)
#   Strapi 4.26 api-formenu@56d28ae      :1348   (version servie en prod lors de passage-1)
#   carte formenu@main                   :3341   (9bd9974) -> Strapi :1347
#   admin admin-formenu@main             :3342   (8a27024) -> Strapi :1347
#   vitrine formenu-front@master         :3343   (5327c28 + vitrine-construction-locale.patch) -> Strapi :1347
#   carte formenu@17a0c67                :3351   (version servie en prod lors de passage-1) -> Strapi :1348
# usage : demarrer.sh [build]   (build : reconstruit les quatre Next sous le verrou, un à la fois)
# Variables : FORMENU_WT (dossier des worktrees), FORMENU_VERROU (fichier de verrou flock).
set -euo pipefail
ICI=$(cd "$(dirname "$0")" && pwd)
WT=${FORMENU_WT:-$HOME/clonedrepo/_ext/goal-wt}
VERROU=${FORMENU_VERROU:-${TMPDIR:-/tmp}/formenu-v2.lock}
J=${FORMENU_SORTIE:-$ICI/sortie}/journaux
mkdir -p "$J"
export TZ=Europe/Paris NEXT_TELEMETRY_DISABLED=1 FORMENU_HEURE_FIXE=2026-11-02T12:00:00+01:00
HORLOGE="--require $ICI/serveur/horloge.cjs"

attendre() { for _ in $(seq 60); do [ "$(curl -s -o /dev/null -w '%{http_code}' "$1")" = "$2" ] && return 0; sleep 2; done; echo "pas de réponse $2 sur $1"; return 1; }
lancer() { # dossier journal commande...
	local d=$1 j=$2; shift 2
	(cd "$d" && NODE_OPTIONS="$HORLOGE" setsid nohup "$@" > "$J/$j.log" 2>&1 < /dev/null & disown)
}

docker start formenu-l1-db >/dev/null
for _ in $(seq 30); do docker exec formenu-l1-db pg_isready -U strapi >/dev/null 2>&1 && break; sleep 1; done
lancer "$WT/l1-api" strapi-main env NODE_ENV=production volta run --node 22.23.4 node node_modules/@strapi/strapi/bin/strapi.js start
lancer "$WT/l1-api-prod" strapi-prod env NODE_ENV=production volta run --node 22.23.4 node node_modules/@strapi/strapi/bin/strapi.js start
attendre http://127.0.0.1:1347/_health 204
attendre http://127.0.0.1:1348/_health 204

if [ "${1:-}" = build ]; then
	for d in l1-carte l1-carte-prod l1-admin; do
		(cd "$WT/$d" && rm -rf .next && NODE_OPTIONS="$HORLOGE" flock "$VERROU" volta run --node 20.20.2 npm run build > "$J/build-$d.log" 2>&1)
	done
	(cd "$WT/l1-vitrine" && rm -rf .next && NODE_OPTIONS="$HORLOGE" FORMENU_API_URL=http://127.0.0.1:1347 flock "$VERROU" volta run --node 24.15.0 npx next build --webpack > "$J/build-l1-vitrine.log" 2>&1)
fi

lancer "$WT/l1-carte" carte-main volta run --node 20.20.2 node_modules/.bin/next start -p 3341 -H 127.0.0.1
lancer "$WT/l1-carte-prod" carte-prod volta run --node 20.20.2 node_modules/.bin/next start -p 3351 -H 127.0.0.1
lancer "$WT/l1-admin" admin-main volta run --node 20.20.2 node_modules/.bin/next start -p 3342 -H 127.0.0.1
lancer "$WT/l1-vitrine" vitrine env FORMENU_API_URL=http://127.0.0.1:1347 volta run --node 24.15.0 node_modules/.bin/next start -p 3343 -H 127.0.0.1
attendre http://127.0.0.1:3341/les-pieds-dans-l-eau 200
attendre http://127.0.0.1:3351/les-pieds-dans-l-eau 200
attendre http://127.0.0.1:3342/auth/signin 200
attendre http://127.0.0.1:3343/ 200
echo "tout répond : carte :3341, carte (heure de capture) :3351, admin :3342, vitrine :3343"

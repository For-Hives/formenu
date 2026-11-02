#!/usr/bin/env bash
# Prépare la copie LOCALE de la base Strapi pour la référence L1 (jamais la prod : hôte 127.0.0.1 imposé).
#  1. remplace la clé du jeton d'API « app et admin formenu (lecture) » (id 3, mêmes droits qu'en prod :
#     allCompany + content-website.find) par une clé locale, et neutralise le jeton full-access (id 1) ;
#  2. crée le restaurateur de test (inscription Strapi) et le rattache au restaurant 1 « Les pieds dans l'eau ».
# Les valeurs sont écrites dans .env.local (à côté de ce script, mode 600) et ne sont jamais affichées.
# usage : preparer-strapi-local.sh <fichier .env de Strapi> [port Strapi=1347] [port Postgres=5562]
set -euo pipefail
ICI=$(cd "$(dirname "$0")" && pwd)
ENV_STRAPI=${1:?fichier .env du Strapi local}
PORT_STRAPI=${2:-1347}
PORT_PG=${3:-5562}
export PGHOST=127.0.0.1 PGPORT=$PORT_PG PGUSER=strapi PGDATABASE=strapi PGPASSWORD=${FORMENU_PG_LOCAL:-formenu_local}
umask 077
SECRETS=$ICI/.env.local
if [ ! -f "$SECRETS" ]; then
	{
		echo "# Identifiants LOCAUX de la référence ForMenu L1 (Postgres local seulement). Ne jamais committer."
		echo "FORMENU_LOCAL_API_TOKEN=$(openssl rand -hex 32)"
		echo "FORMENU_TEST_EMAIL=restaurateur.test@formenu.localhost"
		echo "FORMENU_TEST_USERNAME=restaurateur-test"
		echo "FORMENU_TEST_PASSWORD=Test-$(openssl rand -hex 6)A1!"
	} > "$SECRETS"
fi
set -a; . "$SECRETS"; set +a
SEL=$(grep '^API_TOKEN_SALT=' "$ENV_STRAPI" | cut -d= -f2-)
EMPREINTE=$(printf '%s' "$FORMENU_LOCAL_API_TOKEN" | openssl dgst -sha512 -hmac "$SEL" -r | cut -d' ' -f1)
psql -X -q -v ON_ERROR_STOP=1 -c "update strapi_api_tokens set access_key='$EMPREINTE' where id=3; update strapi_api_tokens set access_key='neutralise-en-local' where id=1;"
unset SEL EMPREINTE
if [ "$(psql -X -At -c "select count(*) from up_users where email='$FORMENU_TEST_EMAIL'")" = 0 ]; then
	jq -nc --arg u "$FORMENU_TEST_USERNAME" --arg e "$FORMENU_TEST_EMAIL" --arg p "$FORMENU_TEST_PASSWORD" \
		'{username:$u,email:$e,password:$p,firstname:"Test",lastname:"Restaurateur"}' |
		curl -sf -o /dev/null -H 'Content-Type: application/json' --data-binary @- "http://127.0.0.1:$PORT_STRAPI/api/auth/local/register"
fi
psql -X -q -v ON_ERROR_STOP=1 -c "insert into up_users_company_links(user_id, company_id, user_order)
	select u.id, 1, u.id from up_users u where u.email='$FORMENU_TEST_EMAIL'
	and not exists (select 1 from up_users_company_links l where l.user_id=u.id);
	update up_users set confirmed=true, blocked=false where email='$FORMENU_TEST_EMAIL';"
code=$(curl -s -o /dev/null -w '%{http_code}' -H "Authorization: Bearer $FORMENU_LOCAL_API_TOKEN" "http://127.0.0.1:$PORT_STRAPI/api/all-company")
echo "jeton local : /api/all-company -> $code ; restaurateur de test rattaché au restaurant 1"

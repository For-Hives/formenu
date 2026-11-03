#!/usr/bin/env bash
# Base des tests de bout en bout : formenu_e2e, recréée de zéro sur le Postgres LOCAL de développement
# (docker compose, 127.0.0.1:5563), migrée, semée (restaurant de démo), puis compte de test au nom fictif.
# Refuse toute base hors de la machine. Appelé par playwright.config.ts avant `next start`.
set -euo pipefail
cd "$(dirname "$0")/../.."
URL="${DATABASE_URL:?DATABASE_URL attendu (base formenu_e2e)}"
case "$URL" in
	*@127.0.0.1:*/formenu_e2e|*@localhost:*/formenu_e2e) ;;
	*) echo "preparer.sh : base refusée (formenu_e2e locale seulement)" >&2; exit 2 ;;
esac
CONTENEUR="${FORMENU_DB_CONTENEUR:-formenu-v2-db}"
docker exec "$CONTENEUR" psql -q -U formenu -d postgres -c "drop database if exists formenu_e2e with (force)" -c "create database formenu_e2e" >/dev/null
mkdir -p tests/e2e/.sortie
rm -f tests/e2e/.sortie/boite-emails.jsonl
export FORMENU_DB_PUSH=0
npx payload migrate >/dev/null
npm run --silent seed
npx tsx scripts/e2e/compte-test.ts

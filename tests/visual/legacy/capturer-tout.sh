#!/usr/bin/env bash
# Deux passages complets de la référence locale (carte, admin, vitrine) + la réplique « heure de capture » de la carte,
# puis les comparaisons. Suppose les serveurs démarrés (voir README). Verrou partagé : un seul travail lourd à la fois.
set -uo pipefail
ICI=$(cd "$(dirname "$0")" && pwd)
VERROU=${FORMENU_VERROU:-${TMPDIR:-/tmp}/formenu-v2.lock}
OUT=${FORMENU_SORTIE:-$ICI/sortie}
# Captures de la prod du 02/11/2026 (passage-1), conservées hors dépôt : FORMENU_REF_PROD=<dossier>
REF_PROD=${FORMENU_REF_PROD:-}
cd "$ICI"
mkdir -p "$OUT/journaux"
# Le lancement précédent est gardé dans $OUT/essai-precedent/ (remplacé à chaque lancement).
rm -rf "$OUT/essai-precedent"; mkdir -p "$OUT/essai-precedent"
for d in reference carte-heure-de-capture comparaisons; do [ -d "$OUT/$d" ] && mv "$OUT/$d" "$OUT/essai-precedent/"; done
node connexion.mjs http://127.0.0.1:3342 "$OUT/etat-admin.json" || exit 1
for p in 1 2; do
  for c in carte admin vitrine; do
    flock "$VERROU" node capturer.mjs "$OUT/reference/passage-$p/$c" --cible $c --etat "$OUT/etat-admin.json" > "$OUT/journaux/capture-$c-$p.log" 2>&1
    echo "passage $p $c : $(tail -1 "$OUT/journaux/capture-$c-$p.log")"
  done
  flock "$VERROU" node capturer.mjs "$OUT/carte-heure-de-capture/passage-$p" --cible carte-prod > "$OUT/journaux/capture-carte-prod-$p.log" 2>&1
  echo "passage $p carte-prod : $(tail -1 "$OUT/journaux/capture-carte-prod-$p.log")"
done
for c in carte admin vitrine; do
  node comparer.mjs "$OUT/reference/passage-1/$c" "$OUT/reference/passage-2/$c" "$OUT/comparaisons/stabilite-$c" > "$OUT/journaux/stabilite-$c.log" 2>&1
  echo "stabilité $c : $(tail -1 "$OUT/journaux/stabilite-$c.log")"
done
node comparer.mjs "$OUT/carte-heure-de-capture/passage-1" "$OUT/carte-heure-de-capture/passage-2" "$OUT/comparaisons/stabilite-carte-heure-de-capture" > "$OUT/journaux/stabilite-carte-prod.log" 2>&1
echo "stabilité carte-heure-de-capture : $(tail -1 "$OUT/journaux/stabilite-carte-prod.log")"
if [ -n "$REF_PROD" ]; then
  node comparer.mjs "$REF_PROD" "$OUT/carte-heure-de-capture/passage-1" "$OUT/comparaisons/prod-contre-local" > "$OUT/journaux/prod-contre-local.log" 2>&1
  echo "prod contre local : $(tail -1 "$OUT/journaux/prod-contre-local.log")"
  # Page de connexion de l'admin : seule page de l'admin capturée en prod.
  for t in bureau tablette telephone; do
    mkdir -p "$OUT/comparaisons/admin-prod/prod/$t" "$OUT/comparaisons/admin-prod/local/$t"
    cp "$REF_PROD/$t/admin-connexion.png" "$OUT/comparaisons/admin-prod/prod/$t/"
    cp "$OUT/reference/passage-1/admin/$t/admin-connexion.png" "$OUT/comparaisons/admin-prod/local/$t/"
  done
  node comparer.mjs "$OUT/comparaisons/admin-prod/prod" "$OUT/comparaisons/admin-prod/local" "$OUT/comparaisons/admin-prod/resultat" > "$OUT/journaux/admin-prod-contre-local.log" 2>&1
  echo "admin (connexion) prod contre local : $(tail -1 "$OUT/journaux/admin-prod-contre-local.log")"
fi
node comparer.mjs "$OUT/carte-heure-de-capture/passage-1" "$OUT/reference/passage-1/carte" "$OUT/comparaisons/heure-de-capture-contre-main" > "$OUT/journaux/heure-contre-main.log" 2>&1
echo "heure de capture contre main : $(tail -1 "$OUT/journaux/heure-contre-main.log")"

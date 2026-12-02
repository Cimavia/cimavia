#!/bin/sh
set -e

# Refuse de démarrer sur une config que la CSP rendrait muette (#816).
#
# Lancé par l'entrypoint de l'image (`/docker-entrypoint.sh`, sous `set -e`) avant
# `20-envsubst-on-templates.sh` : un échec ici arrête le conteneur avant qu'nginx ne serve quoi que
# ce soit. Depuis que la CSP BLOQUE, deux valeurs mal formées ne cassent rien de visible :
# - un DSN Sentry d'une autre forme que `https://<clé>@<hôte>/<projet>` ne donne aucune origine
#   d'ingestion à `connect-src` (la `map` de `nginx.conf`) : le SDK du web est coupé, et la
#   politique part sans `report-uri` — plus aucune erreur ni violation ne remonte ;
# - une origine des médias vide, ou qui n'en est pas une, bloque chaque photo, vidéo et note
#   vocale, upload compris. Un CHEMIN surtout : `https://<hôte>/<bucket>`, sans barre finale, est une
#   source au chemin EXACT pour la CSP, qui refuse alors `/<bucket>/<clé>`. Et un `;`, un `,`, un `'`,
#   un `"` ou une espace casseraient l'en-tête lui-même.
#
# Une variable ABSENTE n'est pas jugée ici : nginx refuse déjà de démarrer, et c'est son message
# que vérifie le smoke test (`web-image.yml`). Un DSN vide reste permis — pas de Sentry.

# La MÊME forme que les deux `map "${CMV_SENTRY_DSN}"` de `nginx.conf` : l'une change, l'autre suit.
dsn_form='^https?://[^@/]+@[^/]+/[0-9]+$'
# Une origine, barre finale tolérée (`/` seul est une source par préfixe : tout chemin passe).
media_form="^https?://[^/[:space:];,'\"]+/?\$"

# matches <valeur> <regex étendue> : la valeur ENTIÈRE. grep juge ligne par ligne, et une première
# ligne conforme suivie d'autre chose passerait — là où la regex PCRE d'nginx voit toute la chaîne.
matches() {
  case "$1" in
    *"
"*) return 1 ;;
  esac
  printf '%s' "$1" | grep -Eq "$2"
}

if [ -n "${CMV_SENTRY_DSN:-}" ] && ! matches "$CMV_SENTRY_DSN" "$dsn_form"; then
  echo "$0: CMV_SENTRY_DSN n'a pas la forme https://<clé>@<hôte>/<projet> : la CSP couperait Sentry sans bruit." >&2
  exit 1
fi

if [ -n "${CMV_MEDIA_URL+x}" ] && ! matches "$CMV_MEDIA_URL" "$media_form"; then
  echo "$0: CMV_MEDIA_URL doit être l'origine http(s) du stockage, sans chemin : la CSP bloquerait chaque média." >&2
  exit 1
fi

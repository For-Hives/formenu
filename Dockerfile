# ForMenu v2 : image de production (Next 16 en sortie standalone + Payload 3).
# Construite par Coolify depuis ce dépôt (voir docs/deploiement-coolify.md). Aucun secret n'entre dans l'image :
# seules les variables NEXT_PUBLIC_* sont figées au build (arguments ci-dessous), tout le reste est lu au démarrage.
# Étiquette et empreinte complètes sur chaque FROM : Renovate les monte ensemble (gestionnaire dockerfile).
FROM node:26.15.1-trixie-slim@sha256:a74d637856659a6f5bb7e8e815a0c9c0be1901711ae0d0279c1e8a53e8d0c27e AS deps
WORKDIR /app
COPY package.json package-lock.json ./
# Aucun script d'installation de dépendance, comme dans la CI (voir allowScripts dans package.json).
RUN npm ci --ignore-scripts --no-audit --no-fund

FROM node:26.15.1-trixie-slim@sha256:a74d637856659a6f5bb7e8e815a0c9c0be1901711ae0d0279c1e8a53e8d0c27e AS build
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
# Adresse publique de la carte (bouton de langue de la carte), figée dans le code envoyé au navigateur.
ARG NEXT_PUBLIC_URL=https://app.formenu.fr
ARG NEXT_PUBLIC_URL_ALT=https://app.formenu.fr
# Google Tag Manager de la vitrine (ex. GTM-XXXXXXX) : vide par défaut, rien n'est chargé (src/components/vitrine/Document.tsx).
ARG NEXT_PUBLIC_GTM_ID=
ENV NEXT_PUBLIC_URL=${NEXT_PUBLIC_URL} NEXT_PUBLIC_URL_ALT=${NEXT_PUBLIC_URL_ALT} NEXT_PUBLIC_GTM_ID=${NEXT_PUBLIC_GTM_ID}
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# postbuild : scripts/verifier-fuites.mjs échoue si un secret apparaît dans .next/static.
RUN npm run build

FROM node:26.15.1-trixie-slim@sha256:a74d637856659a6f5bb7e8e815a0c9c0be1901711ae0d0279c1e8a53e8d0c27e AS run
WORKDIR /app
# FORMENU_MIGRER_AU_DEMARRAGE : migrations Payload (src/migrations) appliquées au démarrage, avant de servir.
# FORMENU_FICHIERS : fichiers envoyés quand S3 n'est pas configuré, dans un volume et jamais dans le conteneur.
ENV NODE_ENV=production \
	NEXT_TELEMETRY_DISABLED=1 \
	PORT=3000 \
	HOSTNAME=0.0.0.0 \
	TZ=Europe/Paris \
	FORMENU_MIGRER_AU_DEMARRAGE=1 \
	FORMENU_FICHIERS=/data
RUN groupadd --system formenu && useradd --system --gid formenu formenu && mkdir -p /data && chown formenu:formenu /data
COPY --from=build --chown=formenu:formenu /app/public ./public
COPY --from=build --chown=formenu:formenu /app/.next/standalone ./
COPY --from=build --chown=formenu:formenu /app/.next/static ./.next/static
USER formenu
VOLUME ["/data"]
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=60s --retries=3 \
	CMD node -e "fetch('http://127.0.0.1:3000/admin/connexion').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "server.js"]

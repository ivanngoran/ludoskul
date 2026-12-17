# Front Ludoskul — build Vite puis nginx durci (revue sécurité M5/E7).
# À construire depuis la racine du dépôt : docker build -f apps/web/Dockerfile .
FROM node:22-slim AS build
WORKDIR /app
ENV HUSKY=0
RUN corepack enable
COPY pnpm-workspace.yaml pnpm-lock.yaml package.json turbo.json tsconfig.base.json ./
COPY packages/shared/package.json ./packages/shared/
COPY packages/ui/package.json ./packages/ui/
COPY apps/web/package.json ./apps/web/
RUN pnpm install --frozen-lockfile --filter @ludoskul/web...
COPY packages/shared ./packages/shared
COPY packages/ui ./packages/ui
COPY apps/web ./apps/web
# URL publiques de l'API (vides = même origine, derrière un reverse proxy).
ARG VITE_API_URL=""
ARG VITE_WS_URL=""
ENV VITE_API_URL=$VITE_API_URL VITE_WS_URL=$VITE_WS_URL
RUN pnpm --filter @ludoskul/shared build \
    && pnpm --filter @ludoskul/ui build \
    && pnpm --filter @ludoskul/web build

FROM nginx:stable-alpine
# Origines autorisées pour fetch/WebSocket dans l'en-tête CSP (ex. "'self' https://api.ludoskul.app wss://api.ludoskul.app").
ENV CSP_CONNECT_SRC="'self'"
# Le gabarit est rendu au démarrage par l'image officielle (envsubst) vers /etc/nginx/conf.d/default.conf.
COPY apps/web/nginx.conf /etc/nginx/templates/default.conf.template
COPY --from=build /app/apps/web/dist /usr/share/nginx/html
EXPOSE 80

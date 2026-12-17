# API Ludoskul — image de production (revue sécurité E7/M6).
# À construire depuis la racine du dépôt : docker build -f apps/api/Dockerfile .
FROM node:22-slim AS base
WORKDIR /app
# OpenSSL requis par les moteurs Prisma ; HUSKY=0 : aucun hook git dans l'image.
RUN apt-get update \
    && apt-get install -y --no-install-recommends openssl ca-certificates \
    && rm -rf /var/lib/apt/lists/*
ENV HUSKY=0
RUN corepack enable

FROM base AS build
COPY pnpm-workspace.yaml pnpm-lock.yaml package.json turbo.json tsconfig.base.json ./
COPY packages/shared/package.json ./packages/shared/
COPY apps/api/package.json ./apps/api/
# Le postinstall de l'API lance `prisma generate` : le schéma doit déjà être là.
COPY apps/api/prisma ./apps/api/prisma
RUN pnpm install --frozen-lockfile --filter @ludoskul/api...
COPY packages/shared ./packages/shared
COPY apps/api ./apps/api
RUN pnpm --filter @ludoskul/api exec prisma generate \
    && pnpm --filter @ludoskul/shared build \
    && pnpm --filter @ludoskul/api build

FROM base AS runtime
ENV NODE_ENV=production
COPY --from=build --chown=node:node /app /app
USER node
WORKDIR /app/apps/api
EXPOSE 3001
HEALTHCHECK --interval=30s --timeout=5s CMD node -e "fetch('http://localhost:3001/health').then(r=>{if(!r.ok)process.exit(1)}).catch(()=>process.exit(1))"
# Migrations puis démarrage, sans pnpm au runtime. En production, le serveur refuse
# de démarrer si un secret manque ou est faible (assertProdConfig).
CMD ["sh", "-c", "./node_modules/.bin/prisma migrate deploy && exec node dist/server.js"]

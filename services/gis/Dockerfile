# SIGURA GIS service - build context = repo root
FROM node:20.19-alpine

WORKDIR /app
RUN apk add --no-cache openssl && corepack enable

# Install ter-pin pada lockfile root (workspace)
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY services/gis/package.json services/gis/package.json
RUN --mount=type=cache,target=/root/.local/share/pnpm/store \
    pnpm install --frozen-lockfile

# Schema Prisma dari root repo - generate client lokal image ini
COPY prisma/schema.prisma ./prisma/schema.prisma
COPY prisma/migrations/20260723000000_atomic_wilkerstat_import ./prisma/migrations/20260723000000_atomic_wilkerstat_import
RUN pnpm exec prisma generate --schema=./prisma/schema.prisma

COPY services/gis/tsconfig.json ./services/gis/
COPY services/gis/src ./services/gis/src
COPY services/gis/docker-entrypoint.sh /usr/local/bin/gis-entrypoint
RUN chmod +x /usr/local/bin/gis-entrypoint

ENV PORT=4000
EXPOSE 4000
ENTRYPOINT ["gis-entrypoint"]
CMD ["./node_modules/.bin/tsx", "services/gis/src/main.ts"]

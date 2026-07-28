# SIGURA GIS service - build context = repo root (butuh prisma/schema.prisma + lockfile workspace root)
FROM oven/bun:1-alpine

WORKDIR /app

# Install ter-pin pada lockfile root (workspace)
COPY package.json bun.lock ./
COPY services/gis/package.json services/gis/package.json
RUN bun install --frozen-lockfile

# Schema Prisma dari root repo - generate client lokal image ini
COPY prisma/schema.prisma ./prisma/schema.prisma
COPY prisma/migrations/20260723000000_atomic_wilkerstat_import ./prisma/migrations/20260723000000_atomic_wilkerstat_import
RUN bunx prisma generate --schema=./prisma/schema.prisma

COPY services/gis/tsconfig.json ./services/gis/
COPY services/gis/src ./services/gis/src
COPY services/gis/docker-entrypoint.sh /usr/local/bin/gis-entrypoint
RUN chmod +x /usr/local/bin/gis-entrypoint

WORKDIR /app/services/gis

ENV PORT=4000
EXPOSE 4000
ENTRYPOINT ["gis-entrypoint"]
CMD ["bun", "src/main.ts"]

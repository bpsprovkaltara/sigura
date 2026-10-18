# SIGURA GIS service - build context = repo root
FROM node:20.19-alpine

WORKDIR /app
# Corepack di node:20.19-alpine tidak mengekstrak bin pnpm 12.6.0 (pnpm.cjs hilang).
RUN apk add --no-cache openssl && npm install -g pnpm@12.6.0

# Install ter-pin pada lockfile root (workspace)
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY services/gis/package.json services/gis/package.json
RUN --mount=type=cache,target=/root/.local/share/pnpm/store \
    pnpm install --frozen-lockfile

# Schema saja. Migrasi aditif dijalankan entrypoint web, bukan image ini.
COPY prisma/schema.prisma ./prisma/schema.prisma
RUN pnpm exec prisma generate --schema=./prisma/schema.prisma

# Modul root yang diimpor lewat alias @/* pada tsconfig GIS.
COPY src ./src
COPY services/gis/tsconfig.json ./services/gis/tsconfig.json
COPY services/gis/src ./services/gis/src
COPY services/gis/docker-entrypoint.sh /usr/local/bin/gis-entrypoint
RUN chmod +x /usr/local/bin/gis-entrypoint

ENV PORT=4000
EXPOSE 4000
ENTRYPOINT ["gis-entrypoint"]
# --tsconfig wajib: tanpa tsconfig GIS, tsx menolak decorator Nest dan alias @/*.
CMD ["./node_modules/.bin/tsx", "--tsconfig", "services/gis/tsconfig.json", "services/gis/src/main.ts"]

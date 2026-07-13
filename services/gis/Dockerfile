# SIGURA GIS service — build context = repo root (butuh prisma/schema.prisma)
FROM oven/bun:1-alpine

WORKDIR /app

COPY services/gis/package.json ./
RUN bun install

# Schema Prisma dari root repo — generate client lokal image ini
COPY prisma/schema.prisma ./prisma/schema.prisma
RUN bunx prisma generate --schema=./prisma/schema.prisma

COPY services/gis/tsconfig.json ./
COPY services/gis/src ./src

ENV PORT=4000
EXPOSE 4000
CMD ["bun", "src/main.ts"]

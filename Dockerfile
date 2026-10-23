# syntax=docker/dockerfile:1.4

# Stage 1: dependencies with the pinned Node.js + bun toolchain
FROM node:20.19-alpine AS deps
RUN apk add --no-cache libc6-compat openssl
WORKDIR /app
COPY --from=oven/bun:1.3.14-alpine /usr/local/bin/bun /usr/local/bin/bun
# Hanya binary yang disalin; bunx (dipakai preinstall) adalah symlink ke bun.
RUN ln -s bun /usr/local/bin/bunx

# Copy package files (termasuk workspace member - wajib untuk frozen lockfile)
COPY package.json bun.lock ./
COPY services/gis/package.json services/gis/package.json

# Use cache mount for bun's install cache
RUN --mount=type=cache,target=/root/.bun/install/cache \
    bun install --frozen-lockfile

# Stage 2: Builder
FROM deps AS builder

# Copy prisma schema first and generate (better caching)
COPY prisma ./prisma
RUN ./node_modules/.bin/prisma generate

# Copy source files
COPY src ./src
COPY public ./public
COPY next.config.ts tsconfig.json postcss.config.mjs ./
COPY components.json ./

# Copy operational scripts
COPY scripts ./scripts
COPY bps_username.txt ./bps_username.txt

# Copy package.json for build script
COPY package.json ./

# Environment variables for build
ENV NEXT_TELEMETRY_DISABLED=1
ENV NODE_OPTIONS="--max-old-space-size=4096"

# Use cache mount for Next.js cache
RUN --mount=type=cache,target=/app/.next/cache \
    bun run build

# Stage 3: Bun runtime. Build tetap di Node (stage di atas).
FROM oven/bun:1.3.14-alpine AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1

# Install only required runtime dependencies
RUN apk add --no-cache libc6-compat openssl libgcc libstdc++

# Create non-root user
RUN addgroup --system --gid 1001 nodejs && \
    adduser --system --uid 1001 nextjs

# Copy public assets
COPY --from=builder /app/public ./public

# Create uploads directory
RUN mkdir -p /app/public/uploads/photos && \
    chown -R nextjs:nodejs /app/public/uploads

# Copy standalone build (minimal footprint)
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static

# Copy runtime tools for Prisma migrations and operational TypeScript scripts.
COPY --from=builder --chown=nextjs:nodejs /app/node_modules ./node_modules
COPY --from=builder --chown=nextjs:nodejs /app/prisma ./prisma

# Copy scripts for admin tasks
COPY --from=builder --chown=nextjs:nodejs /app/scripts ./scripts

# Copy bps_username.txt for user seeding
COPY --from=builder --chown=nextjs:nodejs /app/bps_username.txt ./bps_username.txt

# Make entrypoint executable
RUN chmod +x ./scripts/docker-entrypoint.sh

USER nextjs

EXPOSE 3000

ENV PORT=3000
ENV HOSTNAME="0.0.0.0"

# Use entrypoint script for initialization (db migrations, user seeding)
ENTRYPOINT ["./scripts/docker-entrypoint.sh"]

# Default command passed to entrypoint
CMD ["bun", "server.js"]

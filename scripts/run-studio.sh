#!/bin/sh
# Script to run Prisma Studio inside Docker container
# Usage: docker compose exec app sh scripts/run-studio.sh

echo "Starting Prisma Studio on port 5555..."
echo "Access at: http://localhost:5555"
echo "Or: https://<your-cloudflare-tunnel>:5555"
echo ""

npx prisma studio --hostname 0.0.0.0 --port 5555

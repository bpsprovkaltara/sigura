#!/bin/bash
set -e

echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "   SIGURA Docker Quick Deployment"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""

# Check if .env.production exists
if [ ! -f .env.production ]; then
    echo "📝 Creating .env.production file..."

    # Generate NEXTAUTH_SECRET
    NEXTAUTH_SECRET=$(openssl rand -base64 32)

    cat > .env.production << EOF
# Database
DATABASE_URL="postgresql://sigura:sigura_password_2026@db:5432/sigura_production"

# NextAuth
NEXTAUTH_URL="http://localhost:3000"
NEXTAUTH_SECRET="$NEXTAUTH_SECRET"

# App Configuration
NODE_ENV="production"
EOF

    echo "✅ .env.production created"
    echo ""
    echo "⚠️  IMPORTANT: Update NEXTAUTH_URL with your domain before deploying to production!"
    echo ""
else
    echo "✅ .env.production already exists"
    echo ""
fi

# Ask for confirmation
echo "This will:"
echo "  1. Build Docker images"
echo "  2. Start PostgreSQL database"
echo "  3. Start Next.js application"
echo "  4. Verify an ACTIVE Wilkerstat master exists"
echo "  5. Create admin user (admin@sigura.local)"
echo ""
read -p "Continue? [y/N] " -n 1 -r
echo ""

if [[ ! $REPLY =~ ^[Yy]$ ]]; then
    echo "❌ Deployment cancelled"
    exit 0
fi

echo ""
echo "🔨 Step 1/5: Building Docker images..."
docker-compose build

echo ""
echo "🚀 Step 2/5: Starting services..."
docker-compose up -d

echo ""
echo "⏳ Waiting for database to be ready..."
sleep 5

# Wait for database to be healthy
until docker-compose exec -T db pg_isready -U sigura > /dev/null 2>&1; do
    echo "   Database is starting up..."
    sleep 2
done

echo "✅ Database is ready"

echo ""
echo "📦 Step 3/5: Applying additive runtime migration..."
docker-compose exec -T app npx prisma db execute \
    --schema=prisma/schema.prisma \
    --file=prisma/migrations/20260719000000_submission_idempotency_v1_retirement/migration.sql

echo ""
echo "🗺️  Step 4/5: Verifying active Wilkerstat master..."
ACTIVE_AREAS=$(docker-compose exec -T db psql -U sigura -d sigura_production -Atc 'SELECT count(*) FROM "Area" a JOIN "WilkerstatVersion" v ON v.id = a."versionId" WHERE v.status = '\''ACTIVE'\'';')
if [ "$ACTIVE_AREAS" -lt "1" ]; then
    echo "❌ No Area rows exist for an ACTIVE WilkerstatVersion."
    echo "   Import the version through the approved GIS import workflow, then rerun deployment."
    exit 1
fi
echo "✅ Active Wilkerstat master contains $ACTIVE_AREAS areas"

echo ""
echo "👤 Step 5/5: Creating admin user..."
docker-compose exec -T app npm run create:admin

echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "   ✅ SIGURA Deployment Complete!"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""
echo "🌐 Application URL: http://localhost:3000"
echo "📊 Database: localhost:5432"
echo ""
echo "👤 Admin Credentials:"
echo "   Email:    admin@sigura.local"
echo "   Password: admin123"
echo ""
echo "⚠️  IMPORTANT: Change admin password after first login!"
echo ""
echo "📝 Useful Commands:"
echo "   make logs        - View application logs"
echo "   make shell       - Open shell in app container"
echo "   make db-shell    - Open database shell"
echo "   make restart     - Restart services"
echo "   make down        - Stop services"
echo ""
echo "📖 Full documentation: ./DEPLOY.md"
echo ""

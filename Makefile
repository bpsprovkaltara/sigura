# SIGURA Docker Deployment Makefile

.PHONY: help build up down restart logs shell db-shell create-admin clean

# Default target
help:
	@echo "SIGURA Docker Commands:"
	@echo ""
	@echo "  make build         - Build Docker images"
	@echo "  make up            - Start all services"
	@echo "  make down          - Stop all services"
	@echo "  make restart       - Restart all services"
	@echo "  make logs          - View application logs"
	@echo "  make shell         - Open shell in app container"
	@echo "  make db-shell      - Open PostgreSQL shell"
	@echo "  make create-admin  - Create admin user"
	@echo "  make studio        - Start Prisma Studio (port 5555)"
	@echo "  make clean         - Remove containers and volumes"
	@echo ""

# Build Docker images
build:
	@echo "🔨 Building Docker images..."
	docker-compose build

# Start all services
up:
	@echo "🚀 Starting SIGURA services..."
	docker-compose up -d
	@echo "✅ Services started!"
	@echo "App: http://localhost:3000"
	@echo "Database: localhost:5432"

# Stop all services
down:
	@echo "⏹️  Stopping SIGURA services..."
	docker-compose down

# Restart all services
restart:
	@echo "🔄 Restarting SIGURA services..."
	docker-compose restart

# View logs
logs:
	docker-compose logs -f app

# View database logs
logs-db:
	docker-compose logs -f db

# Open shell in app container
shell:
	docker-compose exec app sh

# Open PostgreSQL shell
db-shell:
	docker-compose exec db psql -U sigura -d sigura_production

# Create admin user
create-admin:
	@echo "👤 Creating admin user..."
	docker-compose exec app npm run create:admin

# Apply the additive F6 migration. V1 drops only run through retire:v1.
db-migrate:
	@echo "📦 Applying additive runtime migration..."
	docker-compose exec app npx prisma@5.22.0 db execute --schema=prisma/schema.prisma --file=prisma/migrations/20260719000000_submission_idempotency_v1_retirement/migration.sql

# Generate Prisma client
db-generate:
	@echo "🔧 Generating Prisma client..."
	docker-compose exec app npx prisma@5.22.0 generate

# Open Prisma Studio (accessible at http://localhost:5555)
studio:
	@echo "🎨 Starting Prisma Studio..."
	@echo "Access at: http://localhost:5555"
	docker-compose exec app sh scripts/run-studio.sh

# Alias for backwards compatibility
db-studio: studio

# Clean up everything (WARNING: removes volumes)
clean:
	@echo "🧹 Cleaning up Docker resources..."
	@echo "⚠️  This will remove all containers, images, and volumes!"
	@read -p "Are you sure? [y/N] " -n 1 -r; \
	if [[ $$REPLY =~ ^[Yy]$$ ]]; then \
		docker-compose down -v; \
		docker rmi sigura-app 2>/dev/null || true; \
		echo "✅ Cleanup complete"; \
	else \
		echo "❌ Cleanup cancelled"; \
	fi

# Development: rebuild and restart
dev-restart:
	@echo "🔄 Rebuilding and restarting..."
	docker-compose down
	docker-compose build
	docker-compose up -d
	@echo "✅ Development restart complete"

# Production: build optimized image
prod-build:
	@echo "🏭 Building production image..."
	docker build -t sigura:production .

# Backup database
backup-db:
	@echo "💾 Backing up database..."
	@mkdir -p backups
	docker-compose exec -T db pg_dump -U sigura sigura_production > backups/sigura_$(shell date +%Y%m%d_%H%M%S).sql
	@echo "✅ Backup saved to backups/"

# Restore database
restore-db:
	@echo "📥 Restoring database..."
	@read -p "Enter backup file path: " backup; \
	docker-compose exec -T db psql -U sigura sigura_production < $$backup
	@echo "✅ Database restored"

# Check status
status:
	@echo "📊 SIGURA Status:"
	@docker-compose ps

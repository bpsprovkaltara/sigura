#!/bin/bash

# SIGURA Deployment Script
# Quick deploy dengan Docker Compose

set -e

echo "🚀 SIGURA Deployment"
echo "===================="
echo ""

# Check if docker-compose is installed
if ! command -v docker-compose &> /dev/null; then
    echo "❌ docker-compose not found. Please install Docker Compose first."
    exit 1
fi

# Stop existing containers
echo "📦 Stopping existing containers..."
docker-compose down

# Rebuild images
echo "🔨 Building Docker images..."
docker-compose build --no-cache

# Start containers
echo "🚀 Starting containers..."
docker-compose up -d

# Wait for containers to be healthy
echo "⏳ Waiting for containers to be ready..."
sleep 5

# Check container status
echo ""
echo "📊 Container Status:"
docker-compose ps

# Check uploads volume
echo ""
echo "💾 Uploads Volume:"
docker volume inspect pustaka_uploads_data --format '{{ .Mountpoint }}' || echo "Volume not found"

# Show logs
echo ""
echo "📋 Recent Logs:"
docker-compose logs --tail=20

echo ""
echo "✅ Deployment complete!"
echo ""
echo "🌐 Application: http://localhost:3000"
echo "📊 Database: postgresql://sigura:***@localhost:5432/sigura_production"
echo ""
echo "Commands:"
echo "  - View logs:    docker-compose logs -f"
echo "  - Stop:         docker-compose down"
echo "  - Restart:      docker-compose restart"
echo ""

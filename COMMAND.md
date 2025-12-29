1. Backup database dulu:
docker exec sigura-db pg_dump -U sigura sigura_production > backup_$(date +%Y%m%d).sql

2. Jalankan migration SQL:
# Copy file ke server
scp prisma/migrations/migrate_to_kbli_category.sql user@server:/tmp/

# Jalankan migration
docker exec -i sigura-db psql -U sigura -d sigura_production < /tmp/migrate_to_kbli_category.sql

3. Rebuild dan deploy Docker image:
# Di server production
docker-compose down
docker-compose build --no-cache app
docker-compose up -d
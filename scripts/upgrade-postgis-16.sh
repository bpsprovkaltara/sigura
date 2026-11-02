#!/usr/bin/env bash
# Upgrade sekali jalan: salin data PostGIS 14 (volume <project>_postgres_data)
# ke PostGIS 16 (volume <project>_postgres16_data) lewat pg_dump/pg_restore.
#
# Idempoten: bila volume PG16 sudah ada, script tidak melakukan apa-apa. Volume
# PG14 yang hilang dianggap salah konfigurasi (fail-closed), kecuali instalasi
# baru dinyatakan eksplisit dengan ALLOW_EMPTY_PG16=1. Volume PG14 tidak pernah dihapus agar
# rollback ke image PG14 tetap mungkin. Dijalankan deploy.yml setelah
# `docker compose down` dan sebelum `up`, sehingga tidak ada penulis lain.
set -euo pipefail

PROJECT="${COMPOSE_PROJECT_NAME:-sigura}"
OLD_VOLUME="${PROJECT}_postgres_data"
NEW_VOLUME="${PROJECT}_postgres16_data"
OLD_IMAGE="imresamu/postgis:14-3.5-alpine"
OLD_CONTAINER="${PROJECT}-db14-upgrade"
DB_NAME="sigura_production"
DB_USER="sigura"
DUMP_DIR="${UPGRADE_DUMP_DIR:-$HOME/sigura-backups}"

log() { echo "[postgis16] $*"; }

if docker volume inspect "$NEW_VOLUME" >/dev/null 2>&1; then
  log "volume $NEW_VOLUME sudah ada, lewati."
  exit 0
fi
if ! docker volume inspect "$OLD_VOLUME" >/dev/null 2>&1; then
  # Tanpa pagar ini, nama project/volume yang keliru membuat PG16 kosong lalu
  # entrypoint mem-bootstrap schema kosong di production.
  if [ "${ALLOW_EMPTY_PG16:-}" = "1" ]; then
    log "volume $OLD_VOLUME tidak ada; ALLOW_EMPTY_PG16=1, instalasi baru."
    exit 0
  fi
  log "volume $OLD_VOLUME tidak ditemukan. Volume postgres_data yang ada:"
  docker volume ls --filter label=com.docker.compose.volume=postgres_data
  log "periksa COMPOSE_PROJECT_NAME; untuk instalasi baru set ALLOW_EMPTY_PG16=1."
  exit 1
fi

wait_for() {
  local i
  for i in $(seq 1 90); do
    if "$@" >/dev/null 2>&1; then return 0; fi
    sleep 2
  done
  log "timeout menunggu: $*"
  return 1
}

# Hitung baris setiap tabel non-sistem (termasuk spatial_ref_sys) agar sumber
# dan target bisa dibandingkan persis, bukan perkiraan statistik.
COUNT_SQL="SELECT format('SELECT %L || ''='' || count(*) FROM %I.%I', n.nspname || '.' || c.relname, n.nspname, c.relname)
FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE c.relkind IN ('r', 'p') AND n.nspname NOT IN ('pg_catalog', 'information_schema')
  AND n.nspname NOT LIKE 'pg_toast%' ORDER BY 1 \\gexec"

failed=1
cleanup() {
  docker rm -f "$OLD_CONTAINER" >/dev/null 2>&1 || true
  if [ "$failed" -eq 1 ]; then
    # Gagal: buang target setengah jadi agar deploy berikutnya mengulang dari PG14.
    log "gagal; menghapus target PG16 setengah jadi. Volume $OLD_VOLUME utuh."
    docker compose rm -sf db >/dev/null 2>&1 || true
    docker volume rm "$NEW_VOLUME" >/dev/null 2>&1 || true
  fi
}
trap cleanup EXIT

log "menyalakan PG14 sementara dari $OLD_VOLUME..."
docker rm -f "$OLD_CONTAINER" >/dev/null 2>&1 || true
docker run -d --name "$OLD_CONTAINER" -v "$OLD_VOLUME":/var/lib/postgresql/data "$OLD_IMAGE" >/dev/null
wait_for docker exec "$OLD_CONTAINER" pg_isready -U "$DB_USER" -d "$DB_NAME"

mkdir -p "$DUMP_DIR"
DUMP_FILE="$DUMP_DIR/pre_postgis16_$(date +%Y%m%d_%H%M%S).dump"
log "pg_dump -> $DUMP_FILE"
docker exec "$OLD_CONTAINER" pg_dump -U "$DB_USER" -Fc -d "$DB_NAME" > "$DUMP_FILE"
test -s "$DUMP_FILE"
docker exec -i "$OLD_CONTAINER" psql -U "$DB_USER" -d "$DB_NAME" -At -v ON_ERROR_STOP=1 <<< "$COUNT_SQL" > "$DUMP_FILE.counts.old"
# pg_dump tidak membawa role; role selain sigura (pemilik objek/GRANT) ikut disalin.
docker exec "$OLD_CONTAINER" pg_dumpall -U "$DB_USER" --globals-only > "$DUMP_FILE.globals.sql"
docker rm -f "$OLD_CONTAINER" >/dev/null

log "menyalakan PG16 (volume baru $NEW_VOLUME)..."
docker compose up -d db
# Image postgres menjalankan server sementara selama initdb; tunggu init selesai
# agar dropdb tidak berpacu dengan skrip init PostGIS.
wait_for sh -c "docker compose logs db | grep -q 'PostgreSQL init process complete'"
wait_for docker compose exec -T db pg_isready -U "$DB_USER" -d "$DB_NAME"

# Database bawaan init sudah berisi ekstensi PostGIS; restore ke database kosong
# dari template0 agar CREATE EXTENSION dari dump tidak bentrok.
docker compose exec -T db dropdb -U "$DB_USER" --maintenance-db=postgres "$DB_NAME"
docker compose exec -T db createdb -U "$DB_USER" -T template0 "$DB_NAME"
# Tanpa ON_ERROR_STOP: role sigura sudah dibuat init dan akan dilaporkan "already
# exists". Role yang benar-benar hilang tetap digagalkan pg_restore --exit-on-error.
docker compose exec -T db psql -U "$DB_USER" -d postgres -q < "$DUMP_FILE.globals.sql" || true
log "pg_restore..."
docker compose exec -T db pg_restore -U "$DB_USER" -d "$DB_NAME" --exit-on-error < "$DUMP_FILE"
docker compose exec -T db psql -U "$DB_USER" -d "$DB_NAME" -At -v ON_ERROR_STOP=1 <<< "$COUNT_SQL" > "$DUMP_FILE.counts.new"

if ! diff -u "$DUMP_FILE.counts.old" "$DUMP_FILE.counts.new"; then
  log "jumlah baris sumber dan target berbeda."
  exit 1
fi
docker compose exec -T db psql -U "$DB_USER" -d "$DB_NAME" -Atc 'SHOW server_version; SELECT postgis_full_version();'
log "selesai: $(wc -l < "$DUMP_FILE.counts.new") tabel cocok. Volume $OLD_VOLUME dipertahankan untuk rollback."
failed=0

#!/usr/bin/env bash
# Nightly backup of the production database and payment-proof uploads.
#
#   infra/scripts/backup.sh [backup-dir]       (default: /var/backups/spirulina)
#
# Cron (as the deploy user, 02:30 IST):
#   30 2 * * * cd /opt/spirulina && infra/scripts/backup.sh >> /var/log/spirulina-backup.log 2>&1
#
# Copy the resulting files off the server (e.g. rclone to private storage):
# a backup that lives only on the VPS does not survive losing the VPS.
set -euo pipefail

cd "$(dirname "$0")/../.."
COMPOSE=(docker compose -f infra/docker/docker-compose.prod.yml)
BACKUP_DIR="${1:-/var/backups/spirulina}"
KEEP_DAYS="${KEEP_DAYS:-14}"
STAMP="$(date -u +%Y%m%dT%H%M%SZ)"

# shellcheck disable=SC1091
set -a; source .env; set +a

umask 077
mkdir -p "$BACKUP_DIR"

DB_FILE="$BACKUP_DIR/db-$STAMP.dump"
UPLOADS_FILE="$BACKUP_DIR/uploads-$STAMP.tar.gz"

# Custom-format dump: compressed, and restorable table-by-table with pg_restore.
"${COMPOSE[@]}" exec -T postgres \
  pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" --format=custom --no-owner >"$DB_FILE.partial"
mv "$DB_FILE.partial" "$DB_FILE"

"${COMPOSE[@]}" exec -T api tar -czf - -C /var/lib/spirulina uploads >"$UPLOADS_FILE.partial"
mv "$UPLOADS_FILE.partial" "$UPLOADS_FILE"

# Fail loudly if the dump is unreadable rather than discovering it at restore.
"${COMPOSE[@]}" exec -T postgres pg_restore --list <"$DB_FILE" >/dev/null

find "$BACKUP_DIR" -name 'db-*.dump' -mtime +"$KEEP_DAYS" -delete
find "$BACKUP_DIR" -name 'uploads-*.tar.gz' -mtime +"$KEEP_DAYS" -delete

echo "$(date -u +%FT%TZ) backup ok: $DB_FILE ($(du -h "$DB_FILE" | cut -f1)), $UPLOADS_FILE"

#!/usr/bin/env bash
# DISASTER RECOVERY: replace the live database with a backup.
# Stops the API first so no order is written mid-restore. Take a fresh backup
# of the current state before running this unless the database is lost.
#
#   infra/scripts/restore.sh /var/backups/spirulina/db-<stamp>.dump [uploads-<stamp>.tar.gz]
set -euo pipefail

cd "$(dirname "$0")/../.."
COMPOSE=(docker compose -f infra/docker/docker-compose.prod.yml)
DUMP="${1:?usage: restore.sh <db-dump-file> [uploads-archive]}"
UPLOADS="${2:-}"

# shellcheck disable=SC1091
set -a; source .env; set +a

read -r -p "This REPLACES database '$POSTGRES_DB'. Type the database name to continue: " answer
[[ "$answer" == "$POSTGRES_DB" ]] || { echo "Aborted."; exit 1; }

"${COMPOSE[@]}" stop api web
"${COMPOSE[@]}" exec -T postgres pg_restore -U "$POSTGRES_USER" -d "$POSTGRES_DB" \
  --clean --if-exists --no-owner --exit-on-error <"$DUMP"

if [[ -n "$UPLOADS" ]]; then
  "${COMPOSE[@]}" run --rm --no-deps -T --entrypoint sh api \
    -c 'rm -rf /var/lib/spirulina/uploads/* && tar -xzf - -C /var/lib/spirulina' <"$UPLOADS"
fi

"${COMPOSE[@]}" up -d api web
echo "Restore complete. Check /health and open a recent order in the admin."

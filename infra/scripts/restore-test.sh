#!/usr/bin/env bash
# Restore drill: load a backup into a throwaway database and sanity-check it.
# Never touches the live database.
#
#   infra/scripts/restore-test.sh /var/backups/spirulina/db-<stamp>.dump
#
# Run monthly and after every schema migration; record the result in the
# operations log.
set -euo pipefail

cd "$(dirname "$0")/../.."
COMPOSE=(docker compose -f infra/docker/docker-compose.prod.yml)
DUMP="${1:?usage: restore-test.sh <db-dump-file>}"
SCRATCH_DB="restore_check_$(date +%s)"

# shellcheck disable=SC1091
set -a; source .env; set +a

cleanup() {
  "${COMPOSE[@]}" exec -T postgres dropdb -U "$POSTGRES_USER" --if-exists "$SCRATCH_DB" || true
}
trap cleanup EXIT

"${COMPOSE[@]}" exec -T postgres createdb -U "$POSTGRES_USER" "$SCRATCH_DB"
"${COMPOSE[@]}" exec -T postgres pg_restore -U "$POSTGRES_USER" -d "$SCRATCH_DB" --no-owner --exit-on-error <"$DUMP"

"${COMPOSE[@]}" exec -T postgres psql -U "$POSTGRES_USER" -d "$SCRATCH_DB" -v ON_ERROR_STOP=1 -At -c "
  select 'orders',      count(*) from orders
  union all select 'order_items', count(*) from order_items
  union all select 'payments',    count(*) from payments
  union all select 'products',    count(*) from products
  union all select 'migrations',  count(*) from drizzle.__drizzle_migrations;
"

echo "Restore drill passed for $DUMP (scratch database dropped)."

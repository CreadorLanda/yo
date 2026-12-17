#!/usr/bin/env bash
# Apply pending migrations on the VPS, through the Postgres container.
#
# There is no `migrate` binary on the host and the database listens on
# loopback only, so `make migrate-up` cannot reach it from a laptop. This does
# the same thing golang-migrate does (run each file in order, record the
# version in schema_migrations) with the safety the real thing needs:
#
#   - a plan first; nothing changes without --apply
#   - refuses to run on a database marked dirty
#   - a compressed backup before the first change
#   - one transaction per migration, version bump inside it, so a failure
#     leaves the database exactly at the last migration that worked
#
#   scp -r server/migrations root@<vps>:/root/migrations-new
#   ssh root@<vps> 'bash -s -- /root/migrations-new' < server/deploy/vps/migrate.sh           # plan
#   ssh root@<vps> 'bash -s -- /root/migrations-new --apply' < server/deploy/vps/migrate.sh   # do it
set -euo pipefail

DIR="${1:?usage: migrate.sh <migrations-dir> [--apply]}"
APPLY="${2:-}"
PG_CONTAINER="${PG_CONTAINER:-docker-postgres-1}"
ENV_FILE="${ENV_FILE:-/opt/yo/.env}"
BACKUP_DIR="${BACKUP_DIR:-/opt/yo/backups}"

if [ -z "${POSTGRES_URL:-}" ]; then
  set -a; . "$ENV_FILE"; set +a
fi
# Queries must not read stdin: when this script is piped into `bash -s`, an
# inherited stdin would let docker swallow the rest of the script.
psql_() { docker exec "$PG_CONTAINER" psql "$POSTGRES_URL" -v ON_ERROR_STOP=1 -qtA "$@" </dev/null; }
# Only this one takes stdin, on purpose: the migration file being applied.
psql_stdin_() { docker exec -i "$PG_CONTAINER" psql "$POSTGRES_URL" -v ON_ERROR_STOP=1 -qtA "$@"; }

read -r current dirty < <(psql_ -F ' ' -c "SELECT version, dirty FROM schema_migrations" | head -1)
echo "database is at version $current (dirty=$dirty)"
[ "$dirty" = "f" ] || { echo "REFUSING: the database is marked dirty. Fix it by hand first." >&2; exit 1; }

pending=()
for f in $(ls "$DIR"/*.up.sql | sort); do
  n=$((10#$(basename "$f" | cut -d_ -f1)))
  [ "$n" -gt "$current" ] && pending+=("$f")
done
if [ "${#pending[@]}" -eq 0 ]; then echo "nothing to apply"; exit 0; fi
echo "pending (${#pending[@]}):"
printf '  %s\n' "${pending[@]##*/}"
if [ "$APPLY" != "--apply" ]; then echo "plan only. Re-run with --apply."; exit 0; fi

mkdir -p "$BACKUP_DIR"; chmod 700 "$BACKUP_DIR"
backup="$BACKUP_DIR/pre-migrate-$(date +%Y%m%d-%H%M%S)-v$current.sql.gz"
docker exec "$PG_CONTAINER" pg_dump "$POSTGRES_URL" | gzip > "$backup"
chmod 600 "$backup"
[ -s "$backup" ] || { echo "backup is empty, stopping" >&2; exit 1; }
echo "backup: $backup ($(du -h "$backup" | cut -f1))"

for f in "${pending[@]}"; do
  n=$((10#$(basename "$f" | cut -d_ -f1)))
  echo "applying $(basename "$f")"
  { cat "$f"; printf '\nUPDATE schema_migrations SET version = %d, dirty = false;\n' "$n"; } \
    | psql_stdin_ --single-transaction -f - >/dev/null
done
echo "done: now at version $(psql_ -c 'SELECT version FROM schema_migrations')"

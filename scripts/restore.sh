#!/bin/sh
# Restores a backup made by scripts/backup.sh. DESTRUCTIVE: replaces the current data.
#
#   scripts/restore.sh --yes backups/db-XXXX.dump [backups/files-XXXX.tar.gz]
#
# Without Docker: set RESTORE_DATABASE_URL (and RESTORE_FILES_DIR for files).
# Tip: rehearse on a scratch database first, e.g. RESTORE_DATABASE_URL=.../careerpilot_restore_test
set -eu

if [ "${1:-}" != "--yes" ] || [ -z "${2:-}" ]; then
  echo "Usage: $0 --yes <db.dump> [files.tar.gz]   (overwrites current data)" >&2
  exit 2
fi
DB=$2
FILES=${3:-}

echo "[restore] database <- $DB"
if [ -n "${RESTORE_DATABASE_URL:-}" ]; then
  pg_restore --clean --if-exists --no-owner --dbname="$RESTORE_DATABASE_URL" "$DB"
else
  docker compose exec -T database sh -c 'pg_restore --clean --if-exists --no-owner -U "$POSTGRES_USER" -d "$POSTGRES_DB"' < "$DB"
fi

if [ -n "$FILES" ]; then
  echo "[restore] files <- $FILES"
  if [ -n "${RESTORE_FILES_DIR:-}" ]; then
    mkdir -p "$RESTORE_FILES_DIR"
    tar -xzf "$FILES" -C "$RESTORE_FILES_DIR"
  else
    docker compose stop storage
    # Extracts over the current files: restored objects replace their current versions.
    docker compose run --rm -T --no-deps --entrypoint sh storage-init -c 'tar -xzf - -C /data && chown -R 65532:65532 /data' < "$FILES"
    docker compose start storage
  fi
fi
echo "[restore] done"

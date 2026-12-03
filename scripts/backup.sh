#!/bin/sh
# Backs up the database (pg_dump, custom format) and uploaded files (tar.gz), verifies both,
# and keeps the newest $BACKUP_KEEP sets (default 14).
#
#   scripts/backup.sh [backup_dir]            # Docker stack (default ./backups)
#
# Without Docker, point it at your own services:
#   BACKUP_DATABASE_URL=postgresql://user:pass@localhost:5433/db \
#   BACKUP_FILES_DIR=/path/to/object-storage/data scripts/backup.sh
#
# Schedule it daily (cron: `0 3 * * * cd /srv/careerpilot && scripts/backup.sh`) and copy the
# backup folder off the server: a backup on the same disk is not a backup.
set -eu

DIR=${1:-./backups}
KEEP=${BACKUP_KEEP:-14}
TS=$(date +%Y%m%d-%H%M%S)
mkdir -p "$DIR"
DB="$DIR/db-$TS.dump"
FILES="$DIR/files-$TS.tar.gz"

echo "[backup] database -> $DB"
if [ -n "${BACKUP_DATABASE_URL:-}" ]; then
  pg_dump --format=custom --no-owner --dbname="$BACKUP_DATABASE_URL" > "$DB"
else
  docker compose exec -T database sh -c 'pg_dump -U "$POSTGRES_USER" --format=custom --no-owner "$POSTGRES_DB"' > "$DB"
fi

echo "[backup] files -> $FILES"
if [ -n "${BACKUP_FILES_DIR:-}" ]; then
  tar -czf "$FILES" -C "$BACKUP_FILES_DIR" .
else
  # storage-init is a plain Alpine container that mounts the same volume as the storage server.
  docker compose run --rm -T --no-deps --entrypoint tar storage-init -czf - -C /data . > "$FILES"
fi

# A backup that cannot be read is worse than none: fail loudly now, not on restore day.
if [ -n "${BACKUP_DATABASE_URL:-}" ]; then
  pg_restore --list "$DB" > /dev/null
else
  docker compose exec -T database pg_restore --list < "$DB" > /dev/null
fi
gzip -t "$FILES"
[ -s "$DB" ] || { echo "[backup] database dump is empty" >&2; exit 1; }

for pattern in 'db-*.dump' 'files-*.tar.gz'; do
  # shellcheck disable=SC2012 # names are generated above, no spaces
  ls -1t "$DIR"/$pattern 2>/dev/null | tail -n +$((KEEP + 1)) | while read -r old; do rm -f -- "$old"; done
done

echo "[backup] OK: $(du -h "$DB" | cut -f1) database, $(du -h "$FILES" | cut -f1) files"

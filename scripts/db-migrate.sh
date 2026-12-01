#!/bin/sh
set -e

MIGRATION_NAME="${1:-init}"

echo "=== Running Prisma migration: ${MIGRATION_NAME} ==="
docker compose exec backend sh -c "
  npx prisma migrate dev --name \"${MIGRATION_NAME}\" &&
  npx prisma generate
"
echo "=== Migration complete ==="

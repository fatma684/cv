#!/bin/sh
set -e

echo "[backend-entrypoint] Starting backend container (NODE_ENV=${NODE_ENV:-development})..."

if [ -f "node_modules/.bin/prisma" ] && [ -f "prisma/schema.prisma" ]; then
  echo "[backend-entrypoint] Generating Prisma client..."
  npx prisma generate >/dev/null 2>&1 || true

  if [ -d "prisma/migrations" ] && [ "$(ls -A prisma/migrations 2>/dev/null)" ]; then
    echo "[backend-entrypoint] Applying Prisma migrations..."
    npx prisma migrate deploy
    if [ "${NODE_ENV:-development}" != "production" ] && [ -f "prisma/seed.ts" ]; then
      echo "[backend-entrypoint] Running idempotent database seed..."
      npx prisma db seed || true
    fi
  else
    echo "[backend-entrypoint] No Prisma migrations directory yet — skipping migrate deploy."
  fi
fi

exec "$@"

#!/bin/sh
set -e

echo "=== Initializing database & Prisma ==="
docker compose exec backend sh -c "
  npx prisma generate &&
  npx prisma migrate deploy &&
  if [ -f prisma/seed.ts ] || [ -f prisma/seed.js ]; then npx prisma db seed; fi
"
echo "=== Database initialization complete ==="

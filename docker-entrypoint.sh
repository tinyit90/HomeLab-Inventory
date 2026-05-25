#!/bin/sh
set -e

echo "→ Warte auf PostgreSQL und synchronisiere das Schema..."
until npx prisma db push --skip-generate >/dev/null 2>&1; do
  echo "  ...Datenbank noch nicht bereit – neuer Versuch in 3s"
  sleep 3
done

echo "→ Lege Standard-Kategorien und Marken an (falls nötig)..."
node prisma/seed.js || true

echo "→ Starte HausLab auf Port 3000..."
exec npm run start

#!/bin/sh
set -e

# Unsichere Beispielwerte gar nicht erst starten
case "$ENCRYPTION_KEY" in ""|0000000000000000*) echo "FEHLER: ENCRYPTION_KEY ist nicht gesetzt. Bitte ./setup.sh ausführen."; exit 1;; esac
case "$NEXTAUTH_SECRET" in ""|HIER_*) echo "FEHLER: NEXTAUTH_SECRET ist nicht gesetzt. Bitte ./setup.sh ausführen."; exit 1;; esac

echo "→ Gleiche das Datenbank-Schema ab..."
n=0
until npx prisma db push --skip-generate; do
  n=$((n + 1))
  if [ "$n" -ge 10 ]; then echo "FEHLER: Datenbank nicht bereit oder Schema nicht anpassbar (siehe oben)."; exit 1; fi
  echo "  ...neuer Versuch in 3s"
  sleep 3
done

echo "→ Lege Standard-Kategorien und Marken an (falls nötig)..."
node prisma/seed.js || true

# Notfall-Export: beim Start und danach alle 24 Stunden
(while true; do node scripts/export.js || true; sleep 86400; done) &

echo "→ Starte HausLab auf Port 3000..."
exec npm run start

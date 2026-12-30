#!/bin/sh
# Erzeugt die .env mit zufälligen Geheimnissen. Überschreibt nie eine vorhandene.
set -e
cd "$(dirname "$0")"
if [ -f .env ]; then echo ".env gibt es schon, nichts geändert."; exit 0; fi
IP="${1:-$(hostname -I 2>/dev/null | awk '{print $1}')}"
IP="${IP:-localhost}"
DBPW="$(openssl rand -hex 16)"
umask 077
cat > .env <<EOF
POSTGRES_USER=hauslab
POSTGRES_PASSWORD=$DBPW
POSTGRES_DB=hauslab
DATABASE_URL="postgresql://hauslab:$DBPW@db:5432/hauslab?schema=public"
NEXTAUTH_URL="http://$IP:3000"
NEXTAUTH_SECRET="$(openssl rand -hex 32)"
ENCRYPTION_KEY="$(openssl rand -hex 32)"
TZ=Europe/Berlin
EOF
echo "Fertig. Adresse der App: http://$IP:3000"
echo "Sichere die Datei .env in deinem Passwortmanager. Ohne ENCRYPTION_KEY sind gespeicherte Passwörter verloren."

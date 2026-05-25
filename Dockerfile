FROM node:20-alpine

# OpenSSL wird von Prisma benötigt
RUN apk add --no-cache openssl

WORKDIR /app

# Abhängigkeiten zuerst (besseres Caching)
COPY package*.json ./
RUN npm install

# Restlichen Code kopieren
COPY . .

# Prisma-Client erzeugen und App bauen (kein DB-Zugriff nötig)
RUN npx prisma generate && npm run build

EXPOSE 3000

# Beim Start: Schema in DB anlegen, Standarddaten seeden, App starten
RUN chmod +x ./docker-entrypoint.sh
CMD ["./docker-entrypoint.sh"]

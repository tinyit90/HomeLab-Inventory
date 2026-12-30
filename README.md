# HausLab – Inventar & Lizenz-Zentrale (selbst gehostet)

Ein selbst gehostetes IT-Asset- und Lizenzmanagement für den Privathaushalt:
**Netzwerk & IP-Verwaltung** (mehrere Wohnungen und Netze, Adresskarte, FRITZ!Box-Import),
Räume, Verknüpfungen zwischen Geräten, Anleitungen, Geräte-Inventar, dynamische Kategorien, Marken mit Farb-Badges, Lizenz- & Abo-Manager
mit Kündigungs-Reminder, 3D-Druck-Studio (Filament & Düsen), Kabel-Verwaltung
(LAN + HDMI/DisplayPort), Passwort-Tresor (Server + privat, **AES-256-GCM-verschlüsselt**),
Rollen (Admin / Standard / Gast) und Druckfunktionen.

**Technik:** Next.js 16 · Prisma 7 · PostgreSQL · NextAuth (Login mit Rollen) · Node.js 22

---

## Inhaltsverzeichnis
1. Voraussetzungen
2. Schnellstart mit Docker (empfohlen)
3. Geheimnisse erzeugen
4. Erster Login
5. Manuelle Installation (ohne Docker)
6. Backups & Updates
7. Sicherheit
8. Problembehebung

---

## 1. Voraussetzungen

**Variante A – Docker (am einfachsten):**
- Ein Rechner/Server, der durchläuft (z. B. dein Proxmox-Host, ein Mini-PC, NAS oder Raspberry Pi 4/5).
- Installiert: **Docker** und **Docker Compose** (in aktuellem Docker bereits als `docker compose` enthalten).

**Variante B – Manuell:**
- **Node.js 22.12+** und **PostgreSQL 14+** auf dem Zielrechner.

---

## 2. Schnellstart mit Docker (empfohlen)

### Schritt 1 – Projekt holen
```bash
git clone https://github.com/tinyit90/HomeLab-Inventory.git /opt/hauslab
cd /opt/hauslab
```

### Schritt 2 – Konfiguration erzeugen
```bash
./setup.sh 192.168.178.50   # die IP deines Servers
```
Das legt die Datei `.env` mit zufälligen Geheimnissen an. Eine vorhandene `.env` bleibt unverändert.
Sichere sie in deinem Passwortmanager.

### Schritt 3 – Starten
```bash
docker compose up -d --build
```
Beim ersten Start wird das Image gebaut, die Datenbank-Tabellen werden automatisch
angelegt und Standard-Kategorien + Marken eingespielt. Das kann 2–5 Minuten dauern.

Fortschritt ansehen:
```bash
docker compose logs -f app
```
Wenn dort `Starte HausLab auf Port 3000` erscheint, ist alles bereit.

### Schritt 4 – Öffnen
Im Browser:
```
http://<SERVER-IP>:3000
```
(z. B. `http://192.168.1.50:3000`). Fertig.

**Stoppen:** `docker compose down`  ·  **Neu starten:** `docker compose up -d`

---

## 3. Geheimnisse erzeugen

`./setup.sh` erledigt das für dich. Von Hand geht es mit `cp .env.example .env` und:

```bash
openssl rand -base64 32   # NEXTAUTH_SECRET
openssl rand -hex 32      # ENCRYPTION_KEY (genau 64 Hex-Zeichen)
```

> ⚠️ **Wichtig:** Wird der `ENCRYPTION_KEY` später geändert oder geht verloren,
> können **bereits gespeicherte Passwörter nicht mehr entschlüsselt** werden.
> Bewahre ihn sicher auf (z. B. im Passwortmanager).

---

## 4. Erster Login

- Beim ersten Aufruf erscheint die Anmeldemaske mit dem Hinweis, ein Konto anzulegen.
- **Das allererste angelegte Konto wird automatisch Administrator.**
- Danach kann sich niemand mehr selbst registrieren. Weitere Konten legt der Admin unter
  **Admin-Zentrale → Benutzer** an.

Rollen kurz erklärt:
- **Administrator:** alles – inkl. Kategorien, Marken, Benutzer und Server-Passwörter.
- **Standard:** Geräte, Lizenzen, 3D-Studio, Kabel und eigene Passwörter pflegen.
- **Gast:** nur lesen (kann aber eigene private Passwörter verwalten).

### Erste Schritte mit IPs

1. **Wohnungen & Räume:** beide Wohnungen und ihre Räume anlegen.
2. **Netzwerk & IPs → Netz:** für jede Wohnung ein Netz anlegen. Beide dürfen denselben Bereich haben.
3. **Von FRITZ!Box einlesen:** holt Namen, IPs und MACs. Dafür in der FRITZ!Box
   „Zugriff für Anwendungen zulassen“ aktivieren und einen Benutzer mit dem Recht
   „FRITZ!Box Einstellungen“ verwenden. Es wird nur gelesen, das Passwort wird nicht gespeichert.
   Der HausLab-Server muss die Box im Netzwerk erreichen können.

---

## 5. Manuelle Installation (ohne Docker)

1. **PostgreSQL** installieren und eine Datenbank + Benutzer anlegen, z. B.:
   ```sql
   CREATE USER hauslab WITH PASSWORD 'deinpasswort';
   CREATE DATABASE hauslab OWNER hauslab;
   ```
2. Im Projektordner `.env` anlegen (`cp .env.example .env`) und anpassen.
   Bei lokaler DB ist der Host **nicht** `db`, sondern `localhost`:
   ```
   DATABASE_URL="postgresql://hauslab:deinpasswort@localhost:5432/hauslab?schema=public"
   ```
   `NEXTAUTH_SECRET` und `ENCRYPTION_KEY` wie in Abschnitt 3 erzeugen.
3. Abhängigkeiten installieren und Datenbank vorbereiten:
   ```bash
   npm install
   npx prisma db push      # legt die Tabellen an
   node --env-file=.env prisma/seed.js         # Standard-Kategorien & Marken
   ```
4. Bauen und starten:
   ```bash
   npm run build
   npm run start           # läuft auf http://localhost:3000
   ```
   Zum Entwickeln stattdessen: `npm run dev`.

Für Dauerbetrieb empfiehlt sich ein Prozessmanager wie **pm2** oder ein systemd-Service.

---

## 6. Backups & Updates

**Backup der Daten** (alle Inhalte liegen in PostgreSQL):
```bash
# Docker-Variante:
docker exec hauslab-db pg_dump -U hauslab hauslab > hauslab-backup-$(date +%F).sql
```
Bei der Docker-Variante liegen die DB-Dateien zusätzlich unter `./data/postgres`.
Sichere auch deine `.env` (enthält den Verschlüsselungs-Key!).

**Notfall-Export:** Beim Start und danach alle 24 Stunden schreibt HausLab eine lesbare Datei nach
`./exports` (Markdown und JSON, die letzten 14 Tage, ohne Passwörter und Lizenzschlüssel). Kopiere den
Ordner regelmäßig auf ein anderes Gerät, sonst fehlt er dir genau beim Serverausfall. Von Hand:
Admin-Zentrale → Notfall-Export. Er ersetzt nicht das Datenbank-Backup oben.

**Wiederherstellen:**
```bash
cat hauslab-backup-DATUM.sql | docker exec -i hauslab-db psql -U hauslab -d hauslab
```

**Update nach Code-Änderungen:**
```bash
docker compose up -d --build
```

---

## 7. Sicherheit

- Passwörter der Benutzerkonten werden mit **bcrypt** gehasht.
- Gespeicherte Geheimnisse (Lizenz-Logins, Server-Zugänge, private Passwörter)
  werden mit **AES-256-GCM** verschlüsselt in der Datenbank abgelegt und nur für
  berechtigte, eingeloggte Nutzer im Klartext angezeigt.
- Schlüssel und Passwort einer Lizenz sehen nur ihr Besitzer und Admins; ohne Besitzer auch Standard-Nutzer.
- Lizenzschlüssel selbst liegen unverschlüsselt in der Datenbank.
- Private Passwörter eines Nutzers sind für andere Nutzer (auch Admins) **nicht**
  im Klartext sichtbar – Admins sehen nur deren Anzahl.
- **Empfehlung:** Betreibe die App nur im eigenen Heimnetz. Wenn du von außen
  zugreifen willst, nutze ein **VPN** (z. B. WireGuard/Tailscale) oder einen
  **Reverse Proxy mit HTTPS** (z. B. Nginx Proxy Manager, Caddy, Traefik).
  Setze `NEXTAUTH_URL` dann auf die öffentliche `https://`-Adresse.

---

## 8. Problembehebung

**Die Seite lädt nicht / „Daten konnten nicht geladen werden".**
- Logs prüfen: `docker compose logs -f app`
- Stimmt das Passwort in `DATABASE_URL` mit `POSTGRES_PASSWORD` überein?

**„ENCRYPTION_KEY fehlt oder ist ungültig".**
- Der Schlüssel muss exakt **64 Hex-Zeichen** lang sein → mit `openssl rand -hex 32` neu erzeugen.

**Login schlägt fehl, obwohl Passwort stimmt.**
- Ist `NEXTAUTH_SECRET` gesetzt? Nach Änderung der `.env`:
  `docker compose up -d --build` ausführen.

**Port 3000 ist belegt.**
- In `docker-compose.yml` das Mapping ändern, z. B. `"8080:3000"`,
  und `NEXTAUTH_URL` entsprechend anpassen (`http://<IP>:8080`).

**Datenbank „neu aufsetzen" (ALLES löschen):**
```bash
docker compose down
sudo rm -rf ./data/postgres
docker compose up -d --build
```

---

Viel Freude mit deiner Zentrale! Bei Fehlern hilft fast immer ein Blick in
`docker compose logs -f app`.


**Tests:** `npm test`

# HausLab

Die Technik im Haus an einem Ort: selbstgebaute PCs, Geräte, Netzwerk, Software, Anleitungen und Lager.
Läuft im eigenen Heimnetz, für PC und Handy, hell und dunkel.

## Was es kann

- **PC-Werkstatt:** Jedes Teil ist ein eigener Eintrag mit Rechnung und Garantie und wandert zwischen PCs und Lager.
  Neue PCs planst du leer oder aus einer Vorlage. HausLab prüft Sockel, RAM, Platz und Netzteil und rechnet die Kosten aus.
- **Geräte:** Handys, Tablets, Laptops, Monitore, Fernseher, Player, Drucker, Peripherie, Kameras, Smart Home
- **3D-Druck:** Drucker, Filament, Wechselwerkzeuge (Düsen, Druckplatten, Module), Werkzeuge, Zubehör und Wunschliste
- **Netzwerk:** IP-Karte pro Netz, MAC-Adressen, FRITZ!Boxen, Switches, Proxmox, VMs. Geräte lassen sich aus der FRITZ!Box einlesen.
- **Software & Dokumente:** Programme, Lizenzen und Abos mit Kündigungsfrist und Monatskosten, Anleitungen, PDFs
- **Lager:** Kabel, Ersatzteile und alte Hardware ohne Rechnung und Garantie

- **Drucken:** Inventar-, Versicherungs- und IP-Listen, Anleitungen und Etiketten mit QR-Code
- **Eigene Kategorien** mit eigenen Feldern und Farben für Marken

## Installieren

Du brauchst Docker mit Docker Compose.

```bash
git clone -b neubau https://github.com/tinyit90/HomeLab-Inventory.git hauslab
cd hauslab
docker compose up -d --build
```

Öffne danach `http://<IP-des-Servers>:3000` und lege **gleich** dein Passwort fest: Das darf, wer die Seite zuerst öffnet.

**Aktualisieren:** `git pull && docker compose up -d --build`

## Sicherung

Alles liegt im Ordner `data`. Kopiere ihn regelmäßig auf ein anderes Gerät.

| Ordner | Inhalt |
|---|---|
| `data/hauslab.db` | die laufende Datenbank |
| `data/files` | Rechnungen, Fotos, PDFs |
| `data/backups` | tägliche Sicherung der Datenbank und ein lesbares Notfallblatt, 14 Tage lang |

**Wiederherstellen:**

```bash
docker compose down
cp data/backups/hauslab-DATUM.db data/hauslab.db
rm -f data/hauslab.db-wal data/hauslab.db-shm
docker compose up -d
```

## FRITZ!Box einlesen

1. In der FRITZ!Box unter Heimnetz → Netzwerk → Netzwerkeinstellungen „Zugriff für Anwendungen zulassen“ aktivieren.
2. Einen FRITZ!Box-Benutzer mit dem Recht „FRITZ!Box Einstellungen“ verwenden.
3. In HausLab ein Netz anlegen und „FRITZ!Box einlesen“ wählen.

HausLab liest nur und speichert das Passwort nicht. Der Server muss die Box im Netzwerk erreichen können.

## Sicherheit

- Nur im Heimnetz oder über VPN betreiben. Die App ist nicht dafür gedacht, offen im Internet zu stehen.
- HausLab speichert keine fremden Passwörter und Lizenzschlüssel, nur den Hinweis, wo sie liegen.
- **Passwort vergessen:** `docker compose exec hauslab node server/reset-password.js`, danach die Seite öffnen und ein neues festlegen.

## Entwickeln

Node.js ab 22.13: `npm ci`, dann `npm run build && npm start`. Tests: `npm test`.
Neue Gerätearten und Felder kommen in `shared/catalog.js`.

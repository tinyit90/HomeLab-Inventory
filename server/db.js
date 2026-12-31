import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";

// Jede Stufe läuft genau einmal. Änderungen immer als neue Stufe anhängen.
const MIGRATIONS = [`
CREATE TABLE account (id INTEGER PRIMARY KEY CHECK (id = 1), name TEXT NOT NULL, hash TEXT NOT NULL);
CREATE TABLE sessions (token TEXT PRIMARY KEY, expires INTEGER NOT NULL);
CREATE TABLE sites (id TEXT PRIMARY KEY, name TEXT NOT NULL);
CREATE TABLE rooms (id TEXT PRIMARY KEY, name TEXT NOT NULL, site_id TEXT NOT NULL REFERENCES sites(id) ON DELETE CASCADE);
CREATE TABLE items (
  id TEXT PRIMARY KEY, type TEXT NOT NULL, name TEXT NOT NULL, brand TEXT, model TEXT, serial TEXT,
  status TEXT NOT NULL DEFAULT 'aktiv',
  room_id TEXT REFERENCES rooms(id) ON DELETE SET NULL,
  parent_id TEXT REFERENCES items(id) ON DELETE SET NULL,  -- steckt in / läuft auf / gehört zu
  uplink_id TEXT REFERENCES items(id) ON DELETE SET NULL,  -- hängt im Netzwerk an
  uplink_port TEXT,
  bought_at TEXT, price REAL, shop TEXT, warranty_until TEXT, url TEXT, notes TEXT,
  specs TEXT NOT NULL DEFAULT '{}', created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
CREATE INDEX items_parent ON items(parent_id);
CREATE TABLE history (id INTEGER PRIMARY KEY, item_id TEXT NOT NULL REFERENCES items(id) ON DELETE CASCADE, at TEXT NOT NULL, text TEXT NOT NULL);
CREATE INDEX history_item ON history(item_id);
CREATE TABLE templates (id TEXT PRIMARY KEY, name TEXT NOT NULL, parts TEXT NOT NULL);
CREATE TABLE networks (id TEXT PRIMARY KEY, name TEXT NOT NULL, cidr TEXT NOT NULL, gateway TEXT, dhcpFrom TEXT, dhcpTo TEXT, vlan INTEGER, notes TEXT, site_id TEXT REFERENCES sites(id) ON DELETE SET NULL);
CREATE TABLE addresses (
  id TEXT PRIMARY KEY, network_id TEXT NOT NULL REFERENCES networks(id) ON DELETE CASCADE, item_id TEXT REFERENCES items(id) ON DELETE CASCADE,
  ip TEXT, mac TEXT, hostname TEXT, label TEXT, assign TEXT NOT NULL DEFAULT 'dhcp', last_seen TEXT, notes TEXT, UNIQUE (network_id, ip));
CREATE TABLE docs (id TEXT PRIMARY KEY, title TEXT NOT NULL, body TEXT NOT NULL DEFAULT '', updated_at TEXT NOT NULL);
-- Dokument oder Programm (source) gehört zu einem Eintrag
CREATE TABLE links (source TEXT NOT NULL, item_id TEXT NOT NULL REFERENCES items(id) ON DELETE CASCADE, PRIMARY KEY (source, item_id));
CREATE TABLE files (id TEXT PRIMARY KEY, item_id TEXT REFERENCES items(id) ON DELETE CASCADE, doc_id TEXT REFERENCES docs(id) ON DELETE CASCADE, name TEXT NOT NULL, mime TEXT, size INTEGER NOT NULL, kind TEXT NOT NULL, created_at TEXT NOT NULL);
`, `
-- Alte Hardware ohne Rechnung und Garantie
ALTER TABLE items ADD COLUMN legacy INTEGER NOT NULL DEFAULT 0;
ALTER TABLE items ADD COLUMN year INTEGER;
ALTER TABLE items ADD COLUMN condition TEXT;
ALTER TABLE items ADD COLUMN plan TEXT;
`, `
CREATE TABLE types (id TEXT PRIMARY KEY, area TEXT NOT NULL, label TEXT NOT NULL, plural TEXT NOT NULL, icon TEXT NOT NULL, fields TEXT NOT NULL);
CREATE TABLE brands (id TEXT PRIMARY KEY, name TEXT NOT NULL, color TEXT NOT NULL);
`, `
ALTER TABLE items ADD COLUMN lent_to TEXT;
ALTER TABLE items ADD COLUMN lent_at TEXT;
ALTER TABLE items ADD COLUMN lent_until TEXT;
ALTER TABLE items ADD COLUMN power_w REAL;
ALTER TABLE items ADD COLUMN power_h REAL;
ALTER TABLE items ADD COLUMN standby_w REAL;
CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE sent (id TEXT PRIMARY KEY, at TEXT NOT NULL);
-- Online-Prüfung nur dort, wo der Adressbereich eindeutig ist
ALTER TABLE networks ADD COLUMN monitor INTEGER NOT NULL DEFAULT 0;
UPDATE networks SET monitor = 1 WHERE cidr IN (SELECT cidr FROM networks GROUP BY cidr HAVING COUNT(*) = 1);
CREATE TABLE plans (id TEXT PRIMARY KEY, name TEXT NOT NULL, site_id TEXT REFERENCES sites(id) ON DELETE SET NULL);
CREATE TABLE pins (item_id TEXT PRIMARY KEY REFERENCES items(id) ON DELETE CASCADE, plan_id TEXT NOT NULL REFERENCES plans(id) ON DELETE CASCADE, x REAL NOT NULL, y REAL NOT NULL);
CREATE TABLE prints (id TEXT PRIMARY KEY, name TEXT NOT NULL, printed_at TEXT NOT NULL, printer_id TEXT REFERENCES items(id) ON DELETE SET NULL, minutes INTEGER, result TEXT NOT NULL, notes TEXT, uses TEXT NOT NULL DEFAULT '[]');
CREATE TABLE tasks (id TEXT PRIMARY KEY, item_id TEXT NOT NULL REFERENCES items(id) ON DELETE CASCADE, name TEXT NOT NULL, every_days INTEGER, every_hours REAL, last_done TEXT NOT NULL);
ALTER TABLE files ADD COLUMN plan_id TEXT REFERENCES plans(id) ON DELETE CASCADE;
ALTER TABLE files ADD COLUMN print_id TEXT REFERENCES prints(id) ON DELETE CASCADE;
`];

export function openDb(dir) {
  fs.mkdirSync(path.join(dir, "files"), { recursive: true });
  const db = new DatabaseSync(path.join(dir, "hauslab.db"));
  db.exec("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;");
  const from = db.prepare("PRAGMA user_version").get().user_version;
  if (from > MIGRATIONS.length) throw new Error("Die Datenbank stammt aus einer neueren HausLab-Version.");
  for (let i = from; i < MIGRATIONS.length; i++) db.exec(`BEGIN; ${MIGRATIONS[i]}; PRAGMA user_version = ${i + 1}; COMMIT;`);

  const cache = new Map();
  const q = (sql) => cache.get(sql) || (cache.set(sql, db.prepare(sql)), cache.get(sql));
  return {
    all: (sql, ...a) => q(sql).all(...a),
    get: (sql, ...a) => q(sql).get(...a),
    run: (sql, ...a) => q(sql).run(...a),
    // Legt an oder ersetzt nur die genannten Spalten. Tabellen- und Spaltennamen kommen immer aus dem Code.
    save(table, row) {
      const k = Object.keys(row);
      q(`INSERT INTO ${table} (${k.join(",")}) VALUES (${k.map(() => "?").join(",")}) ON CONFLICT(id) DO UPDATE SET ${k.filter((x) => x !== "id").map((x) => `${x}=excluded.${x}`).join(",")}`).run(...Object.values(row));
    },
    tx(fn) {
      db.exec("BEGIN IMMEDIATE");
      try { const r = fn(); db.exec("COMMIT"); return r; } catch (e) { db.exec("ROLLBACK"); throw e; }
    },
    close: () => db.close(),
  };
}

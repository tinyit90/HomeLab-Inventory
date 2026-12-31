import { serve } from "@hono/node-server";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { openDb } from "./db.js";
import { createApp } from "./app.js";
import { createMonitor } from "./online.js";
import { startReminders } from "./notify.js";
import { makeReport } from "./report.js";

const dir = path.resolve(process.env.DATA_DIR || "data"), port = Number(process.env.PORT || 3000), KEEP = 14;
const backups = path.join(dir, "backups");
fs.mkdirSync(backups, { recursive: true });

// Im Container startet der Prozess als root, übernimmt den Datenordner und gibt dann die Rechte ab.
if (process.getuid?.() === 0 && process.env.RUN_AS) {
  const uid = Number(process.env.RUN_AS);
  for (const p of [dir, ...fs.readdirSync(dir, { recursive: true }).map((x) => path.join(dir, x))]) fs.chownSync(p, uid, uid);
  process.setgroups([]); process.setgid(uid); process.setuid(uid);
}

const db = openDb(dir);
const localDay = () => new Date().toLocaleDateString("sv-SE");
function backup() {
  const file = path.join(backups, `hauslab-${localDay()}.db`), tmp = `${file}.tmp`;
  fs.rmSync(tmp, { force: true });
  db.run("VACUUM INTO ?", tmp);
  fs.renameSync(tmp, file);
  return file;
}
const monitor = createMonitor(db);
const { app, store } = createApp({ monitor, db, dir, dist: path.join(path.dirname(fileURLToPath(import.meta.url)), "../dist"), backup });
function nightly() {
  try {
    backup();
    fs.writeFileSync(path.join(backups, `notfallblatt-${localDay()}.md`), makeReport(store.loadAll()));
    for (const re of [/^hauslab-[\d-]{10}\.db$/, /^notfallblatt-[\d-]{10}\.md$/]) for (const f of fs.readdirSync(backups).filter((x) => re.test(x)).sort().slice(0, -KEEP)) fs.rmSync(path.join(backups, f));
  } catch (e) { console.error("Backup fehlgeschlagen:", e.message); }
}
nightly(); setInterval(nightly, 864e5).unref();
monitor.start();
startReminders({ db, store });

const server = serve({ fetch: app.fetch, port }, () => console.log(`HausLab läuft auf Port ${port}`));
for (const s of ["SIGTERM", "SIGINT"]) process.on(s, () => { server.close(() => { db.close(); process.exit(0); }); setTimeout(() => process.exit(0), 3000).unref(); });

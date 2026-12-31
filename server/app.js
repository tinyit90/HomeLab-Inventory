import { Hono } from "hono";
import { getCookie, setCookie, deleteCookie } from "hono/cookie";
import { bodyLimit } from "hono/body-limit";
import { serveStatic } from "@hono/node-server/serve-static";
import fs from "node:fs";
import path from "node:path";
import { Readable } from "node:stream";
import { createStore, newId, UserError } from "./store.js";
import { createAuth, SESSION_DAYS } from "./auth.js";
import { makeReport } from "./report.js";
import { fetchHosts, FritzError } from "./fritz.js";
import { send } from "./notify.js";
import { fetchGuests, fingerprint } from "./proxmox.js";
import { isPrivateIp } from "../shared/ip.js";
import { FILE_KINDS } from "../shared/catalog.js";

const COOKIE = "hauslab";
const INLINE = ["image/png", "image/jpeg", "image/webp", "image/gif", "application/pdf"];
const MAX_FILE = 100 * 1024 * 1024;

export function createApp({ db, dir, dist, backup, monitor }) {
  const app = new Hono(), store = createStore(db), auth = createAuth(db);
  const filePath = (id) => path.join(dir, "files", id);
  const dropFiles = (ids) => ids.forEach((id) => fs.rmSync(filePath(id), { force: true }));
  const remember = (c, token) => setCookie(c, COOKIE, token, { httpOnly: true, sameSite: "Lax", path: "/", maxAge: SESSION_DAYS * 86400 });
  const id = (c) => c.req.param("id");

  app.onError((e, c) => {
    if (e instanceof UserError) return c.json({ error: e.message }, e.status);
    if (e instanceof FritzError) return c.json({ error: e.message }, 502);
    if (e instanceof SyntaxError) return c.json({ error: "Ungültige Anfrage." }, 400);
    if (e.getResponse) return e.getResponse();
    console.error(e);
    return c.json({ error: "Im Server ist etwas schiefgelaufen." }, 500);
  });
  app.use(async (c, next) => {
    await next();
    c.header("X-Content-Type-Options", "nosniff"); c.header("Referrer-Policy", "no-referrer"); c.header("X-Frame-Options", "SAMEORIGIN");
    if (!c.req.path.startsWith("/api")) c.header("Content-Security-Policy", "default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; font-src 'self' data:; object-src 'none'; base-uri 'none'");
    else if (!c.res.headers.has("Cache-Control")) c.header("Cache-Control", "no-store");
  });

  app.get("/api/me", (c) => c.json({ ready: !!auth.account(), user: auth.valid(getCookie(c, COOKIE)) ? { name: auth.account().name } : null }));
  // Eigene Kopfzeile: fremde Webseiten können sie nicht mitschicken und so nichts ändern.
  app.use("/api/*", async (c, next) => {
    if (c.req.method !== "GET" && c.req.header("X-HausLab") !== "1") throw new UserError("Anfrage abgelehnt.", 403);
    await next();
  });
  const json = bodyLimit({ maxSize: 2 * 1024 * 1024, onError: (c) => c.json({ error: "Zu viele Daten auf einmal." }, 413) });
  app.use("/api/*", (c, next) => (c.req.path === "/api/files" ? next() : json(c, next)));
  app.post("/api/setup", async (c) => { const b = await c.req.json(); remember(c, await auth.setup(b.name, b.password)); return c.json({ ok: true }); });
  app.post("/api/login", async (c) => { remember(c, await auth.login((await c.req.json()).password)); return c.json({ ok: true }); });
  app.use("/api/*", async (c, next) => { if (!auth.valid(getCookie(c, COOKIE))) throw new UserError("Bitte neu anmelden.", 401); await next(); });

  app.post("/api/logout", (c) => { auth.logout(getCookie(c, COOKIE)); deleteCookie(c, COOKIE, { path: "/" }); return c.json({ ok: true }); });
  app.post("/api/password", async (c) => { const b = await c.req.json(); remember(c, await auth.change(b.old, b.password)); return c.json({ ok: true }); });
  app.get("/api/data", (c) => c.json(store.loadAll()));

  app.post("/api/items", async (c) => { const b = await c.req.json(); return c.json(db.tx(() => store.saveItem(null, { ...b, id: undefined }))); });
  app.patch("/api/items/:id", async (c) => { const b = await c.req.json(); store.getItem(id(c)); return c.json(db.tx(() => store.saveItem(id(c), { ...b, id: id(c) }))); });
  app.delete("/api/items/:id", (c) => { dropFiles(db.tx(() => store.removeItem(id(c)))); return c.json({ ok: true }); });
  app.get("/api/items/:id/history", (c) => c.json(store.history(id(c))));

  app.post("/api/pcs", async (c) => { const b = await c.req.json(); return c.json(db.tx(() => store.planPc(b.name, b.template))); });
  app.post("/api/pcs/:id/finish", (c) => c.json(db.tx(() => store.finishBuild(id(c)))));
  app.post("/api/pcs/:id/template", async (c) => c.json(store.saveTemplate(id(c), (await c.req.json()).name)));
  app.delete("/api/templates/:id", (c) => { db.run("DELETE FROM templates WHERE id = ?", id(c)); return c.json({ ok: true }); });

  app.post("/api/types", async (c) => c.json(store.saveType(`x_${newId()}`, await c.req.json())));
  app.patch("/api/types/:id", async (c) => { if (!db.get("SELECT id FROM types WHERE id = ?", id(c))) throw new UserError("Kategorie nicht gefunden.", 404); return c.json(store.saveType(id(c), await c.req.json())); });
  app.delete("/api/types/:id", (c) => { store.removeType(id(c)); return c.json({ ok: true }); });
  app.post("/api/brands", async (c) => { store.saveBrand(await c.req.json()); return c.json({ ok: true }); });

  for (const t of ["sites", "rooms", "networks", "addresses", "docs", "plans", "tasks", "prints"]) {
    app.post(`/api/${t}`, async (c) => { const b = await c.req.json(); return c.json(db.tx(() => store.saveSimple(t, newId(), b))); });
    app.patch(`/api/${t}/:id`, async (c) => {
      const old = db.get(`SELECT * FROM ${t} WHERE id = ?`, id(c));
      if (!old) throw new UserError("Eintrag nicht gefunden.", 404);
      const b = await c.req.json();
      return c.json(db.tx(() => store.saveSimple(t, old.id, { ...old, ...b })));
    });
    app.delete(`/api/${t}/:id`, (c) => { dropFiles(db.tx(() => store.removeSimple(t, id(c)))); return c.json({ ok: true }); });
  }

  // Dateien kommen als roher Inhalt und liegen unter einer Zufalls-ID, nie unter ihrem Namen.
  app.post("/api/files", bodyLimit({ maxSize: MAX_FILE, onError: (c) => c.json({ error: "Die Datei ist größer als 100 MB." }, 413) }), async (c) => {
    const { kind, name, ...ids } = c.req.query();
    const [col, table] = Object.entries({ item: "items", doc: "docs", plan: "plans", print: "prints" }).find(([k]) => ids[k]) || [], owner = col && db.get(`SELECT id FROM ${table} WHERE id = ?`, ids[col]);
    if (!owner) throw new UserError("Eintrag nicht gefunden.", 404);
    const data = Buffer.from(await c.req.arrayBuffer());
    if (!data.length) throw new UserError("Die Datei ist leer.");
    const row = { id: newId(), item_id: null, doc_id: null, plan_id: null, print_id: null, [`${col}_id`]: owner.id, name: path.basename(String(name || "Datei").replace(/\\/g, "/")).slice(0, 200), mime: (c.req.header("Content-Type") || "").split(";")[0], size: data.length, kind: Object.hasOwn(FILE_KINDS, kind ?? "") ? kind : "sonstiges", created_at: new Date().toISOString() };
    await fs.promises.writeFile(filePath(row.id), data);
    try { db.save("files", row); } catch (e) { dropFiles([row.id]); throw e; }
    return c.json(row);
  });
  app.get("/api/files/:id", (c) => {
    const f = db.get("SELECT * FROM files WHERE id = ?", id(c));
    if (!f || !fs.existsSync(filePath(f.id))) throw new UserError("Datei nicht gefunden.", 404);
    const inline = INLINE.includes(f.mime) && c.req.query("download") == null;
    return c.body(Readable.toWeb(fs.createReadStream(filePath(f.id))), 200, {
      "Content-Type": inline ? f.mime : "application/octet-stream", "Content-Length": String(f.size), "Cache-Control": "private, max-age=86400",
      "Content-Disposition": `${inline ? "inline" : "attachment"}; filename*=UTF-8''${encodeURIComponent(f.name).replace(/['()*]/g, (x) => "%" + x.charCodeAt(0).toString(16))}`,
    });
  });
  app.delete("/api/files/:id", (c) => { const f = db.get("SELECT id FROM files WHERE id = ?", id(c)); if (f) { db.run("DELETE FROM files WHERE id = ?", f.id); dropFiles([f.id]); } return c.json({ ok: true }); });

  // Das FRITZ!Box-Passwort wird nur für diese Abfrage benutzt und nicht gespeichert.
  app.post("/api/fritz/scan", async (c) => {
    const b = await c.req.json(), net = store.network(b.network_id);
    if (!isPrivateIp(b.host)) throw new UserError("Bitte die lokale IP der FRITZ!Box eintragen, z. B. 192.168.178.1.");
    return c.json({ hosts: store.compare(net, await fetchHosts({ host: b.host.trim(), user: b.user || "", password: b.password || "" })) });
  });
  app.post("/api/fritz/import", async (c) => { const b = await c.req.json(); return c.json(db.tx(() => store.importHosts(b.network_id, b.hosts))); });

  app.post("/api/tasks/:id/done", (c) => { db.tx(() => store.finishTask(id(c))); return c.json({ ok: true }); });
  app.post("/api/pins", async (c) => { const b = await c.req.json(); store.setPin(b.plan_id, b.item_id, b.x, b.y); return c.json({ ok: true }); });
  app.delete("/api/pins/:id", (c) => { db.run("DELETE FROM pins WHERE item_id = ?", id(c)); return c.json({ ok: true }); });
  app.get("/api/online", (c) => c.json(monitor ? monitor.get() : { at: null, online: {} }));
  app.post("/api/online", async (c) => { await monitor?.run(); return c.json(monitor ? monitor.get() : { at: null, online: {} }); });

  app.post("/api/settings/power", async (c) => { const n = Number(String((await c.req.json()).price).replace(",", ".")); if (!(n > 0 && n < 10)) throw new UserError("Bitte den Preis in Euro pro kWh eintragen, z. B. 0,35."); store.setSetting("kwh_price", n); return c.json({ ok: true }); });
  app.post("/api/settings/notify", async (c) => {
    const b = await c.req.json(), old = store.setting("notify");
    let url; try { url = new URL(b.server || "https://ntfy.sh"); } catch { /* siehe unten */ }
    if (!url || !["http:", "https:"].includes(url.protocol)) throw new UserError("Die Server-Adresse ist ungültig.");
    if (!/^[A-Za-z0-9_-]{8,64}$/.test(b.topic || "")) throw new UserError("Das Thema braucht 8 bis 64 Zeichen, nur Buchstaben, Zahlen, - und _.");
    let app_ = old?.app || null; try { app_ = new URL(b.app).origin; } catch { /* ohne Link */ }
    // Ein gespeicherter Token gilt nur für den Server, für den er eingetragen wurde
    const server = url.origin, token = b.token ? String(b.token).trim().slice(0, 300) : old?.server === server && !b.clear_token ? old.token : null;
    store.setSetting("notify", { enabled: !!b.enabled, server, topic: b.topic, token, app: app_ });
    return c.json({ ok: true });
  });
  app.post("/api/settings/notify/test", async (c) => { const cfg = store.setting("notify"); if (!cfg) throw new UserError("Bitte zuerst speichern."); await send(cfg, { title: "HausLab", message: "Es klappt! Hier kommen ab jetzt deine Erinnerungen an.", click: cfg.app }); return c.json({ ok: true }); });

  // Der Proxmox-Token wird nur für diese Abfrage benutzt. Gemerkt werden Adresse und Fingerabdruck.
  app.post("/api/proxmox/scan", async (c) => {
    const b = await c.req.json(), host = String(b.host || "").trim().replace(/^https?:\/\//i, "").replace(/[:/].*$/, ""), port = Number(b.port) || 8006;
    if (!isPrivateIp(host)) throw new UserError("Bitte die lokale IP des Proxmox-Servers eintragen, z. B. 192.168.178.10.");
    if (!/^[^\s!@:]+@[^\s!@]+![^\s=]+$/.test(b.token_id || "") || !/^[\w-]{8,80}$/.test(b.secret || "")) throw new UserError("Die Token-ID sieht so aus: hauslab@pve!lesen. Das Secret ist die lange Zeichenfolge dazu.");
    const print = await fingerprint(host, port), known = store.setting("proxmox"), pin = known?.host === host && known.port === port ? known.fingerprint : null;
    if (print !== pin && b.fingerprint !== print) return c.json({ confirm: print, changed: !!pin });
    const guests = await fetchGuests({ host, port, token: `${b.token_id}=${b.secret}`, pin: print });
    store.setSetting("proxmox", { host, port, token_id: b.token_id, fingerprint: print });
    return c.json({ guests: store.matchGuests(guests, b.server_id || null) });
  });
  app.post("/api/proxmox/import", async (c) => { const b = await c.req.json(); return c.json(db.tx(() => store.importGuests(b.guests, b.server_id || null))); });

  const download = (c, body, type, name) => c.body(body, 200, { "Content-Type": type, "Content-Disposition": `attachment; filename="${name}"` });
  app.get("/api/report", (c) => download(c, makeReport(store.loadAll()), "text/markdown; charset=utf-8", "hauslab-notfallblatt.md"));
  app.get("/api/backup", (c) => { const f = backup(); return download(c, fs.readFileSync(f), "application/octet-stream", path.basename(f)); });
  app.all("/api/*", (c) => c.json({ error: "Nicht gefunden." }, 404));

  const root = path.relative(process.cwd(), dist) || ".";
  app.use("/assets/*", async (c, next) => { await next(); if (c.res.ok) c.header("Cache-Control", "public, max-age=31536000, immutable"); });
  app.use("*", serveStatic({ root }));
  return { app, store };
}

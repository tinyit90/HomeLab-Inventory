import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { openDb } from "../server/db.js";
import { createApp } from "../server/app.js";
import { aboDates, addMonths, monthlyCost } from "../shared/abo.js";
import { dueList, taskState } from "../shared/due.js";
import { yearlyKwh } from "../shared/power.js";
import { remind } from "../server/notify.js";
import { createMonitor, knock } from "../server/online.js";
import { startProxmox } from "./fake-proxmox.mjs";
import http from "node:http";
import { checkBuild } from "../shared/compat.js";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "hauslab-")), db = openDb(dir);
const answers = new Set(["10.9.0.5"]), monitor = createMonitor(db, async (ip) => answers.has(ip));
const { app, store } = createApp({ monitor, db, dir, dist: "dist", backup: () => { const f = path.join(dir, "b.db"); fs.rmSync(f, { force: true }); db.run("VACUUM INTO ?", f); return f; } });
let cookie = "";
async function call(method, url, body, headers = {}) {
  const r = await app.request("/api" + url, { method, headers: { cookie, ...(method === "GET" ? {} : { "X-HausLab": "1" }), ...headers }, body: body && !(body instanceof Uint8Array) ? JSON.stringify(body) : body });
  if (r.headers.get("set-cookie")) cookie = r.headers.get("set-cookie").split(";")[0];
  return { status: r.status, headers: r.headers, body: /json/.test(r.headers.get("content-type") || "") ? await r.json() : await r.text() };
}
const ok = async (...a) => { const r = await call(...a); assert.equal(r.status, 200, JSON.stringify(r.body)); return r.body; };
const item = async (id) => (await ok("GET", "/data")).items.find((i) => i.id === id);
test.after(() => { db.close(); fs.rmSync(dir, { recursive: true }); });

test("Anmeldung", async () => {
  assert.equal((await call("GET", "/data")).status, 401);
  assert.equal((await call("POST", "/setup", { password: "kurz" })).status, 400);
  assert.equal((await call("POST", "/setup", { password: "testtest1" }, { "X-HausLab": "" })).status, 403);
  await ok("POST", "/setup", { name: "Test", password: "testtest1" });
  assert.equal((await call("POST", "/setup", { password: "testtest2" })).status, 403);
  await ok("POST", "/logout"); cookie = "";
  assert.equal((await call("POST", "/login", { password: "falsch" })).status, 401);
  await ok("POST", "/login", { password: "testtest1" });
  await ok("GET", "/data");
});

test("Teile wandern zwischen Lager und PCs", async () => {
  const a = await ok("POST", "/items", { type: "pc", name: "PC A" });
  const gpu = await ok("POST", "/items", { type: "gpu", name: "Karte", status: "lager", price: "299,90", specs: { tdp: "200", quatsch: 1 } });
  assert.equal(gpu.price, 299.9); assert.deepEqual(gpu.specs, { tdp: 200 });
  assert.equal((await ok("PATCH", `/items/${gpu.id}`, { parent_id: a.id })).status, "aktiv");
  const plan = await ok("POST", "/pcs", { name: "Neuer" });
  assert.equal(plan.status, "geplant");
  assert.equal((await ok("PATCH", `/items/${gpu.id}`, { parent_id: plan.id })).status, "lager");
  await ok("POST", "/items", { type: "cpu", name: "Wunsch-CPU", status: "wunsch", parent_id: plan.id, price: 100 });
  await ok("POST", `/pcs/${plan.id}/finish`);
  assert.equal((await item(gpu.id)).status, "aktiv");
  assert.equal((await ok("PATCH", `/items/${gpu.id}`, { status: "defekt" })).parent_id, null);
  const log = (await ok("GET", `/items/${gpu.id}/history`)).map((h) => h.text);
  assert.ok(log.includes("Eingebaut in: PC A") && log.includes("Ausgebaut aus: Neuer") && log.includes("Status: Defekt"));
  assert.equal((await call("PATCH", `/items/${a.id}`, { parent_id: a.id })).status, 400);
  assert.equal((await call("POST", "/items", { type: "gpu", name: " " })).status, 400);
  assert.equal((await call("POST", "/items", { type: "constructor", name: "x" })).status, 400);
});

test("Vorlage speichern und daraus planen", async () => {
  const pc = await ok("POST", "/items", { type: "pc", name: "Original" });
  await ok("POST", "/items", { type: "ram", name: "32 GB", serial: "GEHEIM", parent_id: pc.id, price: 80, specs: { ram_type: "DDR5", size: 32 } });
  const t = await ok("POST", `/pcs/${pc.id}/template`, { name: "Vorlage" });
  assert.ok(!JSON.stringify(t).includes("GEHEIM"));
  const plan = await ok("POST", "/pcs", { name: "Kopie", template: t.id });
  const parts = (await ok("GET", "/data")).items.filter((i) => i.parent_id === plan.id);
  assert.equal(parts.length, 1); assert.equal(parts[0].status, "wunsch"); assert.equal(parts[0].specs.size, 32);
  await ok("DELETE", `/items/${plan.id}`);
  assert.ok(!(await item(parts[0].id)), "Wunschteile verschwinden mit dem Plan");
  await ok("DELETE", `/items/${pc.id}`);
  assert.equal((await ok("GET", "/data")).items.find((i) => i.serial === "GEHEIM").status, "lager");
});

test("Alte Hardware ohne Rechnung", async () => {
  const i = await ok("POST", "/items", { type: "gpu", name: "GTX 660", legacy: 1, year: "2012", condition: "unbekannt", plan: "verkaufen", status: "lager" });
  assert.deepEqual([i.legacy, i.year, i.condition, i.plan], [1, 2012, "unbekannt", "verkaufen"]);
  assert.equal((await ok("PATCH", `/items/${i.id}`, { name: "GTX 660 Ti" })).year, 2012);
  assert.equal((await call("PATCH", `/items/${i.id}`, { year: "alt" })).status, 400);
  assert.equal((await ok("PATCH", `/items/${i.id}`, { plan: "quatsch" })).plan, null);
});

test("3D-Druck: Wunsch passt zum Drucker und wird gekauft", async () => {
  const printer = await ok("POST", "/items", { type: "drucker3d", name: "Drucker" });
  const m = await ok("POST", "/items", { type: "modul", name: "Cutting Module Kit", status: "wunsch", parent_id: printer.id });
  assert.equal(m.status, "wunsch");
  const got = await ok("PATCH", `/items/${m.id}`, { status: "lager" });
  assert.equal(got.parent_id, printer.id);
  assert.ok((await ok("GET", `/items/${m.id}/history`)).some((h) => h.text === "Zugeordnet zu: Drucker"));
});

test("Eigene Kategorien und Markenfarben", async () => {
  const t = await ok("POST", "/types", { label: "Konsole", area: "geraete", icon: "Tv", fields: [{ label: "Speicher", type: "number", unit: "GB" }, { label: " " }] });
  assert.equal(t.fields.length, 1); const key = t.fields[0].key;
  assert.equal((await call("POST", "/types", { label: "monitor", area: "geraete" })).status, 400);
  assert.equal((await call("POST", "/types", { label: "X", area: "werkstatt" })).status, 400);
  const i = await ok("POST", "/items", { type: t.id, name: "Alte Konsole", brand: "Sony", specs: { [key]: "500" } });
  assert.equal(i.specs[key], 500);
  assert.equal((await ok("PATCH", `/types/${t.id}`, { ...t, label: "Spielkonsole" })).fields[0].key, key);
  assert.equal((await call("DELETE", `/types/${t.id}`)).status, 400);
  assert.match(await ok("GET", "/report"), /Spielkonsole[\s\S]*Speicher:\*\* 500 GB/);
  await ok("DELETE", `/items/${i.id}`); await ok("DELETE", `/types/${t.id}`);
  assert.equal((await call("POST", "/items", { type: t.id, name: "x" })).status, 400);
  await ok("POST", "/brands", { name: "Sony", color: "#112233" }); await ok("POST", "/brands", { name: "SONY", color: "#445566" });
  assert.deepEqual((await ok("GET", "/data")).brands.map((b) => b.color), ["#445566"]);
  assert.equal((await call("POST", "/brands", { name: "Sony", color: "red;x" })).status, 400);
});

test("Abos: Termine und Kosten", () => {
  const abo = (specs, price = 120) => ({ type: "software", status: "aktiv", price, specs: { license: "Abo", ...specs } });
  assert.equal(addMonths("2027-01-31", 1), "2027-02-28");
  assert.deepEqual(aboDates(abo({ interval: "jährlich", expires: "2025-03-01", cancel_by: "2025-02-01" }), "2026-12-30"), { expires: "2027-03-01", cancel_by: "2027-02-01" });
  assert.equal(aboDates(abo({ interval: "monatlich", expires: "2026-01-31" }), "2026-02-10").expires, "2026-02-28");
  assert.equal(aboDates(abo({ interval: "jährlich", expires: "2025-03-01", cancelled: "ja" }), "2026-12-30").expires, "2025-03-01");
  assert.equal(monthlyCost(abo({ interval: "jährlich" })), 10); assert.equal(monthlyCost(abo({ interval: "vierteljährlich" }, 30)), 10);
  assert.equal(monthlyCost(abo({ interval: "jährlich", cancelled: "ja", expires: "2025-01-01" }), "2026-12-30"), null);
  assert.equal(monthlyCost({ ...abo({}), specs: { license: "Kauf", interval: "einmalig" } }), null);
});

test("Verleihen, Strom und Wartung", async () => {
  const i = await ok("POST", "/items", { type: "drucker3d", name: "P1", power_w: "100", power_h: 10, standby_w: 5 });
  assert.equal(yearlyKwh(i), 390.55);
  assert.equal((await call("PATCH", `/items/${i.id}`, { power_h: 25 })).status, 400);
  assert.match((await ok("PATCH", `/items/${i.id}`, { lent_to: "Max", lent_until: "2026-01-05" })).lent_at, /^20/);
  assert.equal((await ok("PATCH", `/items/${i.id}`, { lent_to: "" })).lent_until, null);
  const log = (await ok("GET", `/items/${i.id}/history`)).map((h) => h.text);
  assert.ok(log.includes("Verliehen an: Max") && log.includes("Zurück von: Max"));
  assert.equal((await call("POST", "/tasks", { item_id: i.id, name: "Schmieren" })).status, 400);
  const t = await ok("POST", "/tasks", { item_id: i.id, name: "Schmieren", every_days: 90, every_hours: 10, last_done: "2026-01-01" });
  assert.equal(taskState(t, [], "2026-02-01").due, false); assert.equal(taskState(t, [], "2026-04-01").due, true);
  assert.equal(taskState(t, [{ printer_id: i.id, printed_at: "2026-01-02", minutes: 600 }], "2026-02-01").due, true);
  await ok("POST", `/tasks/${t.id}/done`);
  assert.ok((await ok("GET", "/data")).tasks[0].last_done > "2026-01-01");
  await ok("DELETE", `/items/${i.id}`);
  assert.equal((await ok("GET", "/data")).tasks.length, 0);
});

test("Druck-Tagebuch zieht Filament ab", async () => {
  const a = await ok("POST", "/items", { type: "filament", name: "A", specs: { total: 1000 } }), b = await ok("POST", "/items", { type: "filament", name: "B", specs: { left: 30 } });
  const left = async (x) => (await item(x.id)).specs.left;
  const p = await ok("POST", "/prints", { name: "Halter", minutes: 95, uses: [{ id: a.id, grams: "50,5" }, { id: b.id, grams: 40 }] });
  assert.equal(await left(a), 949.5); assert.equal(await left(b), 0);
  await ok("PATCH", `/prints/${p.id}`, { uses: [{ id: a.id, grams: 100 }] });
  assert.equal(await left(a), 900); assert.equal(await left(b), 30);
  await ok("PATCH", `/prints/${p.id}`, { name: "Halter 2" });
  assert.equal(await left(a), 900);
  assert.equal((await call("PATCH", `/prints/${p.id}`, { uses: [{ id: a.id, grams: "" }] })).status, 400);
  assert.equal(await left(a), 900);
  await ok("DELETE", `/prints/${p.id}`);
  assert.equal(await left(a), 1000);
});

test("Hausplan", async () => {
  const plan = await ok("POST", "/plans", { name: "EG" }), tv = await ok("POST", "/items", { type: "tv", name: "Plan-TV" });
  const f = await ok("POST", `/files?plan=${plan.id}&name=eg.png`, new TextEncoder().encode("PNG"), { "Content-Type": "image/png" });
  assert.equal(f.plan_id, plan.id);
  await ok("POST", "/pins", { plan_id: plan.id, item_id: tv.id, x: 0.2, y: 0.4 }); await ok("POST", "/pins", { plan_id: plan.id, item_id: tv.id, x: 0.3, y: 0.4 });
  assert.equal((await call("POST", "/pins", { plan_id: plan.id, item_id: tv.id, x: 2, y: 0 })).status, 400);
  assert.deepEqual((await ok("GET", "/data")).pins.map((p) => p.x), [0.3]);
  await ok("DELETE", `/plans/${plan.id}`);
  assert.equal((await ok("GET", "/data")).pins.length, 0); assert.equal((await call("GET", `/files/${f.id}`)).status, 404);
  await ok("DELETE", `/items/${tv.id}`);
});

test("Online-Status", async () => {
  const n = await ok("POST", "/networks", { name: "Test", cidr: "10.9.0.0/24", monitor: 1 });
  assert.equal((await call("POST", "/networks", { name: "Doppelt", cidr: "10.9.0.0/16", monitor: 1 })).status, 400);
  const up = await ok("POST", "/addresses", { network_id: n.id, ip: "10.9.0.5" }), down = await ok("POST", "/addresses", { network_id: n.id, ip: "10.9.0.6" });
  const r = await ok("POST", "/online");
  assert.equal(r.online[up.id], true); assert.equal(r.online[down.id], false);
  assert.ok((await ok("GET", "/data")).addresses.find((a) => a.id === up.id).last_seen);
  await ok("DELETE", `/networks/${n.id}`);
  assert.equal(await knock("127.0.0.1", 1), true, "abgelehnt heißt erreichbar");
});

test("Nachrichten kommen je Stufe nur einmal", async (t) => {
  const got = []; let status = 200;
  const srv = http.createServer((q, s) => { let b = ""; q.on("data", (c) => (b += c)).on("end", () => { got.push({ ...JSON.parse(b), auth: q.headers.authorization }); s.writeHead(status).end("{}"); }); });
  await new Promise((r) => srv.listen(0, r)); t.after(() => srv.close());
  const server = `http://127.0.0.1:${srv.address().port}`;
  assert.equal((await call("POST", "/settings/notify", { server, topic: "kurz" })).status, 400);
  await ok("POST", "/settings/notify", { enabled: true, server, topic: "hauslab-test", token: "tk_1", app: "http://192.168.178.50:3000/x" });
  await ok("POST", "/settings/notify", { enabled: true, server, topic: "hauslab-test" });
  assert.ok(!JSON.stringify(await ok("GET", "/data")).includes("tk_1"));
  await ok("POST", "/settings/notify/test"); assert.equal(got[0].auth, "Bearer tk_1"); assert.equal(got[0].click, "http://192.168.178.50:3000");
  await ok("POST", "/items", { type: "software", name: "Musik", price: 100, specs: { license: "Abo", interval: "jährlich", cancel_by: "2030-06-30", expires: "2030-07-30" } });
  const go = (today) => remind({ db, store, today });
  assert.equal(await go("2030-05-01"), 0);
  status = 500; await assert.rejects(go("2030-06-05")); status = 200;
  assert.equal(await go("2030-06-05"), 1); assert.match(got.at(-1).message, /Musik: Kündigen bis zum 30\.06\.2030/);
  assert.equal(await go("2030-06-06"), 0); assert.equal(await go("2030-06-24"), 1); assert.equal(await go("2030-06-29"), 1);
  assert.ok(dueList(store.loadAll(), "2030-06-29").some((d) => d.kind === "ablauf"));
  await ok("POST", "/settings/notify", { enabled: true, server: "https://anderer.example", topic: "hauslab-test" });
  assert.equal(store.setting("notify").token, null);
  store.setSetting("notify", null);
});

test("Proxmox einlesen", async (t) => {
  const pve = await startProxmox(0); t.after(() => pve.close());
  const { fingerprint, fetchGuests } = await import("../server/proxmox.js"), port = pve.address().port, pin = await fingerprint("127.0.0.1", port), opts = { host: "127.0.0.1", port, token: "hauslab@pve!lesen=11111111-2222-3333-4444-555555555555", pin };
  const seen = pve.requests.length;
  await assert.rejects(fetchGuests({ ...opts, pin: "AA:BB" }), /Zertifikat/); assert.equal(pve.requests.length, seen, "bei falschem Zertifikat wird nichts gesendet");
  await assert.rejects(fetchGuests({ ...opts, token: "x@pve!y=falsch" }), /lehnt/);
  const guests = await fetchGuests(opts);
  assert.equal(guests.length, 2, "ohne Vorlagen"); assert.deepEqual(guests[0].macs, ["BC:24:11:00:01:04"]); assert.equal(guests[0].ram, 2);
  const net = await ok("POST", "/networks", { name: "PVE", cidr: "10.8.0.0/24" }); const a = await ok("POST", "/addresses", { network_id: net.id, ip: "10.8.0.4", mac: "BC:24:11:00:01:04" });
  assert.deepEqual(await ok("POST", "/proxmox/import", { guests }), { created: 2, updated: 0, linked: 1 });
  const d = await ok("GET", "/data"), vm = d.items.find((i) => i.specs.vmid === "104");
  assert.equal(d.items.find((i) => i.id === vm.parent_id).name, "pve1"); assert.equal(d.addresses.find((x) => x.id === a.id).item_id, vm.id);
  await ok("PATCH", `/items/${vm.id}`, { name: "Mein Name", notes: "bleibt" });
  assert.deepEqual(await ok("POST", "/proxmox/import", { guests }), { created: 0, updated: 2, linked: 0 });
  assert.equal((await item(vm.id)).name, "Mein Name");
});

test("Dateien", async () => {
  const it = await ok("POST", "/items", { type: "tv", name: "TV" });
  const f = await ok("POST", `/files?item=${it.id}&kind=rechnung&name=${encodeURIComponent("../../böse „1“.pdf")}`, new TextEncoder().encode("%PDF"), { "Content-Type": "application/pdf" });
  assert.equal(f.name, "böse „1“.pdf");
  assert.match((await call("GET", `/files/${f.id}`)).headers.get("content-disposition"), /^inline/);
  const h = await ok("POST", `/files?item=${it.id}&name=x.html`, new TextEncoder().encode("<script>"), { "Content-Type": "text/html" });
  const r = await call("GET", `/files/${h.id}`);
  assert.match(r.headers.get("content-disposition"), /^attachment/); assert.equal(r.headers.get("content-type"), "application/octet-stream");
  assert.equal(fs.readdirSync(path.join(dir, "files")).length, 2);
  await ok("DELETE", `/items/${it.id}`);
  assert.equal(fs.readdirSync(path.join(dir, "files")).length, 0);
});

test("Netze, Import und Export", async () => {
  const net = (name) => ok("POST", "/networks", { name, cidr: "192.168.178.0/24", gateway: "192.168.178.1" });
  const n1 = await net("Wohnung 1"), n2 = await net("Wohnung 2");
  const srv = await ok("POST", "/items", { type: "server", name: "Proxmox" });
  const a = await ok("POST", "/addresses", { network_id: n1.id, item_id: srv.id, ip: "192.168.178.10", assign: "static" });
  const dup = await call("POST", "/addresses", { network_id: n1.id, ip: "192.168.178.10" });
  assert.equal(dup.status, 400); assert.match(dup.body.error, /Proxmox/);
  await ok("POST", "/addresses", { network_id: n2.id, ip: "192.168.178.10" });
  await ok("PATCH", `/addresses/${a.id}`, { mac: "aabbcc000010" });
  assert.equal((await call("PATCH", `/networks/${n1.id}`, { cidr: "10.0.0.0/24", gateway: "" })).status, 400);
  const imp = (hosts) => ok("POST", "/fritz/import", { network_id: n1.id, hosts });
  const A = "AA:BB:CC:00:00:01", B = "AA:BB:CC:00:00:02";
  assert.deepEqual(await imp([{ ip: "192.168.178.21", mac: A, name: "a", active: true, type: "kamera" }, { ip: "192.168.178.22", mac: B, name: "b" }, { ip: "192.168.178.10", mac: "AA:BB:CC:00:00:03" }]), { created: 2, updated: 0, skipped: 1 });
  assert.deepEqual(await imp([{ ip: "192.168.178.22", mac: A }, { ip: "192.168.178.21", mac: B }]), { created: 0, updated: 2, skipped: 0 });
  const d = await ok("GET", "/data");
  assert.equal(d.addresses.find((x) => x.mac === A).ip, "192.168.178.22");
  assert.ok(d.items.some((i) => i.type === "kamera" && i.name === "a"));
  assert.equal((await call("POST", "/fritz/scan", { network_id: n1.id, host: "127.0.0.1" })).status, 400);
  const doc = await ok("POST", "/docs", { title: "Anleitung", body: "Text", item_ids: [srv.id, "gibtsnicht"] });
  assert.deepEqual((await ok("GET", "/data")).docs.find((x) => x.id === doc.id).item_ids, [srv.id]);
  await ok("PATCH", `/docs/${doc.id}`, { title: "Neu" });
  assert.equal((await ok("GET", "/data")).docs[0].item_ids.length, 1);
  assert.match(await ok("GET", "/report"), /192\.168\.178\.10 \| Proxmox[\s\S]*## Neu/);
  assert.match(await ok("GET", "/backup"), /^SQLite format 3/);
});

test("Passt das zusammen?", () => {
  const p = (type, specs, name = type) => ({ type, name, specs });
  const cpu = p("cpu", { socket: "AM5", tdp: 120, igpu: "nein" }), board = p("board", { socket: "am 5", ram_type: "DDR5", form: "ATX", ram_slots: 4, m2: 1 });
  const errors = (...parts) => checkBuild(parts).results.filter((r) => r.level === "error").map((r) => r.text).join("\n");
  assert.equal(errors(cpu, board, p("gpu", { tdp: 200 })), "");
  assert.match(errors(cpu, p("board", { socket: "LGA1700" })), /Sockel/);
  assert.match(errors(board, p("ram", { ram_type: "DDR4" })), /DDR4/);
  assert.match(errors(board, p("case", { boards: ["Mini-ITX"] })), /ATX/);
  assert.match(errors(cpu, p("gpu", { tdp: 300 }), p("psu", { watt: 400 })), /zu schwach/);
  assert.match(errors(cpu), /Kein Bild/);
  assert.match(errors(p("gpu", { length: 340 }), p("case", { gpu_max: 320 })), /340 mm/);
  assert.match(errors(board, p("drive", { kind: "NVMe-SSD (M.2)" }), p("drive", { kind: "NVMe-SSD (M.2)" })), /M\.2/);
  const r = checkBuild([p("cpu", {}, "CPU X"), board]);
  assert.ok(r.results.some((x) => x.level === "info" && x.text.includes("CPU X"))); assert.ok(r.missing.includes("psu"));
});

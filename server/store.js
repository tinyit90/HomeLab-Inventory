// Fachregeln: Einträge, Umbauten, Vorlagen, Netze.
import crypto from "node:crypto";
import { TYPES, STATUS, CONDITIONS, PLANS, CUSTOM_AREAS, registerTypes } from "../shared/catalog.js";
import { parseCidr, normalizeIp, normalizeMac, inCidr } from "../shared/ip.js";
import { isoToday } from "../shared/due.js";
import { compareHosts } from "./fritz-merge.js";

export class UserError extends Error { constructor(message, status = 400) { super(message); this.status = status; } }
export const newId = () => crypto.randomUUID();
const now = () => new Date().toISOString();
const text = (v, max = 500) => (v == null ? "" : String(v)).trim().slice(0, max) || null;
const number = (v) => { if (v === "" || v == null) return null; const n = Number(String(v).replace(",", ".")); return Number.isFinite(n) ? n : null; };
const isDate = (v) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));
const date = (v, label) => { const t = text(v); if (t && !isDate(t)) throw new UserError(`${label}: Das Datum ist ungültig.`); return t; };
const parse = (row) => row && { ...row, specs: JSON.parse(row.specs) };

function cleanSpecs(type, specs = {}) {
  const out = {};
  for (const x of TYPES[type].fields) {
    const v = specs[x.key];
    if (v == null || v === "") continue;
    if (x.type === "number") { const n = number(v); if (n == null || n < 0) throw new UserError(`${x.label}: Bitte eine Zahl eintragen.`); out[x.key] = n; }
    else if (x.type === "multi") out[x.key] = [v].flat().filter((o) => x.options.includes(o));
    else if (x.type === "select") { if (x.options.includes(v)) out[x.key] = v; }
    else if (x.type === "date") out[x.key] = date(v, x.label);
    else out[x.key] = text(v, 2000);
    if (out[x.key] == null) delete out[x.key];
  }
  return out;
}

export function createStore(db) {
  const getItem = (id) => parse(db.get("SELECT * FROM items WHERE id = ?", id ?? ""));
  const need = (id) => getItem(id) || (() => { throw new UserError("Eintrag nicht gefunden.", 404); })();
  const log = (id, t) => db.run("INSERT INTO history (item_id, at, text) VALUES (?, ?, ?)", id, now(), t);
  const children = (id) => db.all("SELECT * FROM items WHERE parent_id = ?", id).map(parse);
  const exists = (table, id) => id && db.get(`SELECT id FROM ${table} WHERE id = ?`, id);
  const customTypes = () => db.all("SELECT * FROM types ORDER BY label COLLATE NOCASE").map((t) => ({ ...t, fields: JSON.parse(t.fields) }));
  registerTypes(customTypes());

  function saveType(id, b) {
    const label = text(b.label, 60) || fail("Bitte einen Namen eintragen.");
    if (!CUSTOM_AREAS.includes(b.area)) fail("Bitte einen Bereich wählen.");
    if (Object.entries(TYPES).some(([k, t]) => k !== id && t.label.toLowerCase() === label.toLowerCase())) fail(`Die Kategorie „${label}“ gibt es schon.`);
    const fields = (Array.isArray(b.fields) ? b.fields : []).slice(0, 30).map((x) => {
      const type = ["text", "number", "date"].includes(x?.type) ? x.type : "text", unit = type === "number" ? text(x.unit, 12) : null;
      return { key: /^f_[\w-]{1,40}$/.test(x?.key ?? "") ? x.key : `f_${newId()}`, label: text(x?.label, 60), type, ...(unit ? { unit } : {}) };
    }).filter((x) => x.label);
    db.save("types", { id, area: b.area, label, plural: text(b.plural, 60) || label, icon: /^[A-Za-z0-9]{1,30}$/.test(b.icon ?? "") ? b.icon : "Package", fields: JSON.stringify(fields) });
    registerTypes(customTypes());
    return customTypes().find((t) => t.id === id);
  }
  function removeType(id) {
    const n = db.get("SELECT COUNT(*) AS n FROM items WHERE type = ?", id).n;
    if (n) fail(n === 1 ? "In dieser Kategorie steckt noch ein Eintrag. Lösche ihn zuerst." : `In dieser Kategorie stecken noch ${n} Einträge. Lösche sie zuerst.`);
    db.run("DELETE FROM types WHERE id = ?", id);
    registerTypes(customTypes());
  }
  function saveBrand(b) {
    const name = text(b.name, 80) || fail("Marke fehlt.");
    if (!/^#[0-9a-f]{6}$/i.test(b.color ?? "")) fail("Ungültige Farbe.");
    db.save("brands", { id: name.toLowerCase(), name, color: b.color });
  }

  const setLinks = (source, ids) => {
    db.run("DELETE FROM links WHERE source = ?", source);
    for (const id of new Set(ids || [])) if (exists("items", id)) db.run("INSERT INTO links (source, item_id) VALUES (?, ?)", source, id);
  };

  // Speichert einen Eintrag und hält den Umbau-Verlauf fest. Fehlende Felder bleiben unverändert.
  function saveItem(id, patch) {
    const old = id ? getItem(id) : null;
    const m = { ...old, ...patch };
    const def = Object.hasOwn(TYPES, m.type ?? "") ? TYPES[m.type] : null;
    if (!def) throw new UserError("Unbekannte Art.");
    const name = text(m.name);
    if (!name) throw new UserError("Bitte einen Namen eintragen.");
    if (m.status && !Object.hasOwn(STATUS, m.status)) throw new UserError("Unbekannter Status.");
    const price = number(m.price);
    if (m.price != null && m.price !== "" && (price == null || price < 0)) throw new UserError("Preis: Bitte eine Zahl eintragen.");
    const year = number(m.year), legacy = m.legacy && def.area !== "software" ? 1 : 0;
    if (m.year != null && m.year !== "" && !(Number.isInteger(year) && year >= 1950 && year <= new Date().getFullYear() + 1)) throw new UserError("Baujahr: Bitte ein Jahr wie 2012 eintragen.");
    const amount = (k, label, max) => { const n = number(m[k]); if (m[k] != null && m[k] !== "" && (n == null || n < 0 || n > max)) throw new UserError(`${label}: Bitte eine Zahl${max < 100 ? ` bis ${max}` : ""} eintragen.`); return n; };
    const itemId = old?.id || text(m.id, 64) || newId();

    let parentId = m.parent_id || null, status = m.status || "aktiv";
    for (const key of ["parent_id", "uplink_id"]) {
      for (let p = m[key], n = 0; p; p = getItem(p)?.[key], n++) if (p === itemId || n > 50) throw new UserError("Diese Verknüpfung würde im Kreis laufen.");
    }
    const parent = parentId && need(parentId);
    const moved = parentId !== (old?.parent_id || null);
    if (def.part && moved && patch.status === undefined) {
      if (parent && TYPES[parent.type].build) status = parent.status === "geplant" ? (status === "aktiv" ? "lager" : status) : "aktiv";
      else if (!parent && status === "aktiv") status = "lager";
    }
    // Ein verkauftes, defektes oder ins Lager gelegtes Teil steckt nicht mehr im PC
    if (def.part && parent && old && old.status !== status && (["verkauft", "defekt"].includes(status) || (status === "lager" && parent.status !== "geplant"))) parentId = null;

    const row = {
      id: itemId, type: m.type, name, brand: text(m.brand), model: text(m.model), serial: text(m.serial), status,
      room_id: exists("rooms", m.room_id) ? m.room_id : null, parent_id: parentId,
      uplink_id: exists("items", m.uplink_id) ? m.uplink_id : null, uplink_port: text(m.uplink_port),
      bought_at: date(m.bought_at, "Gekauft am"), price, shop: text(m.shop), warranty_until: date(m.warranty_until, "Garantie bis"),
      lent_to: text(m.lent_to), lent_at: text(m.lent_to) ? date(m.lent_at, "Verliehen am") || isoToday() : null, lent_until: text(m.lent_to) ? date(m.lent_until, "Rückgabe bis") : null,
      power_w: amount("power_w", "Verbrauch", 1e5), power_h: amount("power_h", "Stunden pro Tag", 24), standby_w: amount("standby_w", "Standby", 1e5),
      legacy, year, condition: Object.hasOwn(CONDITIONS, m.condition ?? "") ? m.condition : null, plan: Object.hasOwn(PLANS, m.plan ?? "") ? m.plan : null,
      url: text(m.url, 2000), notes: text(m.notes, 20000), specs: JSON.stringify(cleanSpecs(m.type, m.specs)),
      created_at: old?.created_at || now(), updated_at: now(),
    };
    db.save("items", row);
    if (!old) log(itemId, "Angelegt");
    if ((old?.parent_id || null) !== parentId) {
      if (old?.parent_id) log(itemId, `${def.part ? "Ausgebaut aus" : "Nicht mehr zugeordnet zu"}: ${getItem(old.parent_id)?.name ?? "?"}`);
      if (parentId) log(itemId, `${def.part ? "Eingebaut in" : "Zugeordnet zu"}: ${parent.name}`);
    }
    if (old && old.status !== status) log(itemId, `Status: ${STATUS[status]}`);
    if ((old?.lent_to || null) !== row.lent_to) log(itemId, row.lent_to ? `Verliehen an: ${row.lent_to}` : `Zurück von: ${old.lent_to}`);
    if (patch.device_ids) setLinks(itemId, patch.device_ids);
    return getItem(itemId);
  }

  function removeItem(id) {
    const item = need(id), files = [];
    for (const c of children(id)) {
      if (!TYPES[c.type].part) continue;
      if (c.status === "wunsch") files.push(...removeItem(c.id));
      else saveItem(c.id, { parent_id: null });
    }
    files.push(...db.all("SELECT id FROM files WHERE item_id = ?", id).map((x) => x.id));
    db.run("DELETE FROM links WHERE source = ?", id);
    db.run("DELETE FROM items WHERE id = ?", item.id);
    return files;
  }

  const build = (id) => { const pc = need(id); if (!TYPES[pc.type].build) throw new UserError("Das ist kein PC."); return pc; };

  function finishBuild(id) {
    const pc = build(id);
    if (pc.status !== "geplant") throw new UserError("Dieser PC ist schon fertig.");
    saveItem(id, { status: "aktiv" });
    for (const c of children(id)) if (["wunsch", "lager"].includes(c.status)) saveItem(c.id, { status: "aktiv" });
    return getItem(id);
  }

  // Vorlagen merken sich Teile ohne Seriennummer, Rechnung und Garantie.
  function saveTemplate(pcId, name) {
    const pc = build(pcId);
    const parts = children(pcId).filter((c) => TYPES[c.type].part).map(({ type, name, brand, model, price, specs }) => ({ type, name, brand, model, price, specs }));
    if (!parts.length) throw new UserError("In diesem PC sind noch keine Teile eingetragen.");
    const row = { id: newId(), name: text(name) || pc.name, parts: JSON.stringify(parts) };
    db.save("templates", row);
    return { ...row, parts };
  }

  function planPc(name, templateId) {
    const tpl = templateId ? db.get("SELECT * FROM templates WHERE id = ?", templateId) : null;
    if (templateId && !tpl) throw new UserError("Vorlage nicht gefunden.", 404);
    const pc = saveItem(null, { type: "pc", name, status: "geplant" });
    for (const p of tpl ? JSON.parse(tpl.parts) : []) saveItem(null, { ...p, status: "wunsch", parent_id: pc.id });
    return pc;
  }

  const setting = (key) => { const v = db.get("SELECT value FROM settings WHERE key = ?", key); return v ? JSON.parse(v.value) : null; };
  const setSetting = (key, value) => db.run("INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value", key, JSON.stringify(value));
  const typed = (id, type) => (id && getItem(id)?.type === type ? id : null);

  // Druck-Tagebuch: zieht verbrauchtes Filament ab und gibt es beim Ändern oder Löschen zurück
  function spool(id, delta) {
    const f = getItem(id);
    if (!f) return 0;
    const left = f.specs.left ?? f.specs.total;
    if (left == null) return 0;
    const next = Math.max(0, Math.round((left + delta) * 10) / 10);
    db.run("UPDATE items SET specs = ?, updated_at = ? WHERE id = ?", JSON.stringify({ ...f.specs, left: next }), now(), id);
    return Math.round((left - next) * 10) / 10;
  }
  const refund = (id) => { for (const u of JSON.parse(db.get("SELECT uses FROM prints WHERE id = ?", id)?.uses || "[]")) if (u.taken) spool(u.id, u.taken); };

  const simple = {
    plans: (b) => ({ name: text(b.name) || fail("Bitte einen Namen eintragen."), site_id: exists("sites", b.site_id) ? b.site_id : null }),
    tasks(b) {
      const row = { item_id: need(b.item_id).id, name: text(b.name) || fail("Was soll gemacht werden?"), every_days: number(b.every_days), every_hours: number(b.every_hours), last_done: date(b.last_done, "Zuletzt erledigt") || isoToday() };
      if (row.every_days != null && !(Number.isInteger(row.every_days) && row.every_days >= 1 && row.every_days <= 3650)) fail("Tage: Bitte eine ganze Zahl eintragen.");
      if (row.every_hours != null && !(row.every_hours > 0)) fail("Druckstunden: Bitte eine Zahl eintragen.");
      if (!row.every_days && !row.every_hours) fail("Trage ein, wie oft das nötig ist.");
      return row;
    },
    prints(b, id) {
      const minutes = number(b.minutes), name = text(b.name) || fail("Was hast du gedruckt?");
      if (b.minutes != null && b.minutes !== "" && !(minutes >= 0)) fail("Druckzeit: Bitte eine Zahl eintragen.");
      const wanted = (Array.isArray(b.uses) ? b.uses : JSON.parse(b.uses || "[]")).slice(0, 32).map((u) => ({ id: typed(u.id, "filament"), name: text(u.name, 200), grams: number(u.grams) })).filter((u) => u.id || (u.name && u.grams));
      if (wanted.some((u) => !(u.grams > 0))) fail("Filament: Bitte das Gewicht in Gramm eintragen.");
      const row = { name, printed_at: date(b.printed_at, "Datum") || isoToday(), printer_id: typed(b.printer_id, "drucker3d"), minutes: minutes == null ? null : Math.round(minutes), result: ["gut", "teils", "misslungen"].includes(b.result) ? b.result : "gut", notes: text(b.notes, 20000) };
      refund(id);
      return { ...row, uses: JSON.stringify(wanted.map((u) => (u.id ? { ...u, name: getItem(u.id).name, taken: spool(u.id, -u.grams) } : u))) };
    },
    sites: (b) => ({ name: text(b.name) || fail("Bitte einen Namen eintragen.") }),
    rooms: (b) => ({ name: text(b.name) || fail("Bitte einen Namen eintragen."), site_id: exists("sites", b.site_id) ? b.site_id : fail("Bitte eine Wohnung wählen.") }),
    docs: (b) => ({ title: text(b.title) || fail("Bitte einen Titel eintragen."), body: String(b.body ?? "").slice(0, 500000), updated_at: now() }),
    networks(b, id) {
      const net = parseCidr(b.cidr);
      if (!net) fail("Der Adressbereich ist ungültig. Beispiel: 192.168.178.0/24");
      const row = { name: text(b.name) || fail("Bitte einen Namen eintragen."), cidr: net.cidr, vlan: number(b.vlan), notes: text(b.notes, 5000), site_id: exists("sites", b.site_id) ? b.site_id : null, monitor: b.monitor ? 1 : 0 };
      for (const [k, label] of [["gateway", "Router-IP"], ["dhcpFrom", "DHCP von"], ["dhcpTo", "DHCP bis"]]) {
        row[k] = null;
        if (!text(b[k])) continue;
        row[k] = normalizeIp(b[k]);
        if (!row[k] || !inCidr(row[k], net.cidr)) fail(`${label} liegt nicht im Bereich ${net.cidr}.`);
      }
      if (row.vlan != null && !(Number.isInteger(row.vlan) && row.vlan >= 1 && row.vlan <= 4094)) fail("Die VLAN-ID muss zwischen 1 und 4094 liegen.");
      const outside = db.all("SELECT ip FROM addresses WHERE network_id = ? AND ip IS NOT NULL", id).filter((a) => !inCidr(a.ip, net.cidr));
      if (outside.length) fail(`${outside.length} eingetragene IP(s) lägen außerhalb des neuen Bereichs, z. B. ${outside[0].ip}.`);
      if (row.monitor) {
        const other = db.all("SELECT * FROM networks WHERE monitor = 1 AND id <> ?", id).find((o) => { const n = parseCidr(o.cidr); return n.start <= net.end && net.start <= n.end; });
        if (other) fail(`Der Online-Status geht nur für eins der beiden Netze, weil „${other.name}“ denselben Adressbereich hat. Nimm das Netz, in dem der HausLab-Server steht.`);
      }
      return row;
    },
    addresses(b, id) {
      const net = db.get("SELECT * FROM networks WHERE id = ?", b.network_id ?? "") || fail("Bitte ein Netz wählen.");
      const row = {
        network_id: net.id, item_id: exists("items", b.item_id) ? b.item_id : null, ip: text(b.ip), mac: text(b.mac), hostname: text(b.hostname),
        label: text(b.label), notes: text(b.notes, 2000), assign: ["static", "reserved", "dhcp"].includes(b.assign) ? b.assign : "dhcp",
      };
      if (!row.ip && !row.mac) fail("Bitte eine IP- oder MAC-Adresse eintragen.");
      if (row.mac && !(row.mac = normalizeMac(row.mac))) fail("Die MAC-Adresse ist ungültig. Beispiel: AA:BB:CC:11:22:33");
      if (row.ip) {
        row.ip = normalizeIp(row.ip) || fail("Die IP-Adresse ist ungültig.");
        if (!inCidr(row.ip, net.cidr)) fail(`${row.ip} gehört nicht zum Netz ${net.name} (${net.cidr}).`);
        const t = db.get("SELECT a.*, i.name FROM addresses a LEFT JOIN items i ON i.id = a.item_id WHERE a.network_id = ? AND a.ip = ? AND a.id <> ?", net.id, row.ip, id);
        if (t) fail(`${row.ip} ist schon vergeben: ${t.name || t.hostname || t.mac || "ohne Namen"}.`);
      }
      return row;
    },
  };
  function fail(message) { throw new UserError(message); }

  function saveSimple(table, id, body) {
    db.save(table, { id, ...simple[table](body, id) });
    if (table === "docs" && body.item_ids) setLinks(id, body.item_ids);
    return db.get(`SELECT * FROM ${table} WHERE id = ?`, id);
  }
  function removeSimple(table, id) {
    const owner = { docs: "doc_id", plans: "plan_id", prints: "print_id" }[table];
    const files = owner ? db.all(`SELECT id FROM files WHERE ${owner} = ?`, id).map((x) => x.id) : [];
    if (table === "prints") refund(id);
    if (table === "docs") db.run("DELETE FROM links WHERE source = ?", id);
    db.run(`DELETE FROM ${table} WHERE id = ?`, id);
    return files;
  }

  const network = (id) => db.get("SELECT * FROM networks WHERE id = ?", id ?? "") || (() => { throw new UserError("Netz nicht gefunden.", 404); })();
  const compare = (net, hosts) => compareHosts(hosts, db.all("SELECT a.*, i.name AS item_name FROM addresses a LEFT JOIN items i ON i.id = a.item_id WHERE a.network_id = ?", net.id)
    .map((a) => ({ ...a, device: a.item_name ? { name: a.item_name } : null })), net.cidr);

  function importHosts(networkId, hosts) {
    const net = network(networkId);
    if (!Array.isArray(hosts)) fail("Ungültige Anfrage.");
    const input = hosts.slice(0, 2000).map((h) => ({ ip: normalizeIp(h.ip), mac: normalizeMac(h.mac), active: !!h.active, name: text(h.name, 200), label: text(h.label, 50), type: Object.hasOwn(TYPES, h.type ?? "") ? h.type : null })).filter((h) => h.mac);
    const rows = compare(net, input), ok = rows.filter((r) => ["new", "moved", "known"].includes(r.status));
    // Erst alte IPs freigeben, damit getauschte DHCP-Adressen nicht kollidieren
    const known = new Set(ok.filter((r) => r.status === "known").map((r) => r.addressId)), moving = new Set(ok.filter((r) => r.status === "moved").map((r) => r.addressId)), ips = new Set(ok.map((r) => r.ip).filter(Boolean));
    for (const a of db.all("SELECT * FROM addresses WHERE network_id = ?", net.id)) {
      if (!known.has(a.id) && (moving.has(a.id) || (ips.has(a.ip) && a.assign === "dhcp"))) db.run("UPDATE addresses SET ip = NULL WHERE id = ?", a.id);
    }
    let created = 0, updated = 0; const used = new Set();
    for (const r of ok) {
      const ip = r.ip && !used.has(r.ip) ? r.ip : null; if (ip) used.add(ip);
      const seen = r.active ? now() : null;
      if (r.addressId) {
        db.run("UPDATE addresses SET ip = COALESCE(?, ip), mac = ?, hostname = COALESCE(hostname, ?), label = COALESCE(label, ?), last_seen = COALESCE(?, last_seen) WHERE id = ?", ip, r.mac, r.name, r.label, seen, r.addressId);
        updated++;
      } else {
        const item = r.type ? saveItem(null, { type: r.type, name: r.name || r.mac }) : null;
        db.save("addresses", { id: newId(), network_id: net.id, item_id: item?.id ?? null, ip, mac: r.mac, hostname: r.name, label: r.label, assign: "dhcp", last_seen: seen });
        created++;
      }
    }
    return { created, updated, skipped: rows.length - ok.length };
  }

  function setPin(planId, itemId, x, y) {
    if (!exists("plans", planId)) fail("Plan nicht gefunden.");
    need(itemId);
    if (![x, y].every((n) => typeof n === "number" && n >= 0 && n <= 1)) fail("Ungültige Position.");
    db.run("INSERT INTO pins (item_id, plan_id, x, y) VALUES (?, ?, ?, ?) ON CONFLICT(item_id) DO UPDATE SET plan_id = excluded.plan_id, x = excluded.x, y = excluded.y", itemId, planId, x, y);
  }
  function finishTask(id) {
    const t = db.get("SELECT * FROM tasks WHERE id = ?", id) || (() => { throw new UserError("Aufgabe nicht gefunden.", 404); })();
    db.run("UPDATE tasks SET last_done = ? WHERE id = ?", isoToday(), id);
    log(t.item_id, `Wartung erledigt: ${t.name}`);
  }

  // Bekannte VMs erkennt HausLab an VMID und Server, sonst am Namen ohne VMID.
  function matchGuests(guests, serverId) {
    const vms = db.all("SELECT * FROM items WHERE type = 'vm'").map(parse), taken = new Set();
    return guests.map((g) => {
      const host = serverId || db.all("SELECT * FROM items WHERE type = 'server'").map(parse).find((s) => [s.name, s.specs.cluster].some((n) => n?.toLowerCase() === g.node.toLowerCase()))?.id || null;
      const hit = vms.find((v) => !taken.has(v.id) && v.specs.vmid === g.vmid && (v.parent_id === host || !v.parent_id)) || vms.find((v) => !taken.has(v.id) && !v.specs.vmid && v.name.toLowerCase() === g.name.toLowerCase());
      if (hit) taken.add(hit.id);
      return { ...g, item_id: hit?.id || null, server_id: host };
    });
  }
  function importGuests(guests, serverId) {
    if (serverId && !typed(serverId, "server")) fail("Server nicht gefunden.");
    if (!Array.isArray(guests)) fail("Ungültige Anfrage.");
    const clean = guests.slice(0, 1000).map((g) => ({ vmid: text(g?.vmid, 12), name: text(g?.name, 200), node: text(g?.node, 100) || "Proxmox", kind: g?.kind, state: g?.state, cores: g?.cores, ram: g?.ram, disk: g?.disk, os: text(g?.os, 60), macs: (Array.isArray(g?.macs) ? g.macs : []).map(normalizeMac).filter(Boolean) })).filter((g) => g.vmid && g.name);
    let created = 0, updated = 0, linked = 0; const hosts = new Map();
    for (const g of matchGuests(clean, serverId)) {
      let host = g.server_id || hosts.get(g.node);
      if (!host) { host = saveItem(null, { type: "server", name: g.node, specs: { os: "Proxmox VE" } }).id; hosts.set(g.node, host); }
      const old = g.item_id && getItem(g.item_id), specs = Object.fromEntries(Object.entries({ vmid: g.vmid, kind: g.kind, state: g.state, cores: g.cores, ram: g.ram, disk: g.disk, ...(old?.specs.os ? {} : { os: g.os }) }).filter(([, v]) => v != null));
      const item = saveItem(old?.id || null, { type: "vm", name: old?.name || g.name, parent_id: host, specs: { ...old?.specs, ...specs } });
      old ? updated++ : created++;
      for (const mac of g.macs) linked += Number(db.run("UPDATE addresses SET item_id = ? WHERE mac = ? AND item_id IS NULL", item.id, mac).changes);
    }
    return { created, updated, linked };
  }

  function loadAll() {
    const notify = setting("notify");
    const links = new Map();
    for (const l of db.all("SELECT * FROM links")) links.set(l.source, [...(links.get(l.source) || []), l.item_id]);
    return {
      types: customTypes(), brands: db.all("SELECT name, color FROM brands"),
      items: db.all("SELECT * FROM items ORDER BY name COLLATE NOCASE").map(parse).map((i) => (i.type === "software" ? { ...i, device_ids: links.get(i.id) || [] } : i)),
      sites: db.all("SELECT * FROM sites ORDER BY name"), rooms: db.all("SELECT * FROM rooms ORDER BY name"),
      networks: db.all("SELECT * FROM networks ORDER BY name"), addresses: db.all("SELECT * FROM addresses"),
      plans: db.all("SELECT * FROM plans ORDER BY name"), pins: db.all("SELECT * FROM pins"), tasks: db.all("SELECT * FROM tasks ORDER BY name"),
      prints: db.all("SELECT * FROM prints ORDER BY printed_at DESC, rowid DESC").map((p) => ({ ...p, uses: JSON.parse(p.uses) })),
      kwh_price: setting("kwh_price"), notify: notify && { ...notify, token: undefined, has_token: !!notify.token }, proxmox: setting("proxmox"),
      docs: db.all("SELECT * FROM docs ORDER BY title COLLATE NOCASE").map((d) => ({ ...d, item_ids: links.get(d.id) || [] })),
      files: db.all("SELECT * FROM files ORDER BY created_at DESC"),
      templates: db.all("SELECT * FROM templates ORDER BY name").map((t) => ({ ...t, parts: JSON.parse(t.parts) })),
    };
  }

  return { setting, setSetting, setPin, finishTask, matchGuests, importGuests, saveType, removeType, saveBrand, getItem: need, saveItem, removeItem, finishBuild, saveTemplate, planPc, saveSimple, removeSimple, network, compare, importHosts, loadAll,
    history: (id) => db.all("SELECT at, text FROM history WHERE item_id = ? ORDER BY id DESC", id) };
}

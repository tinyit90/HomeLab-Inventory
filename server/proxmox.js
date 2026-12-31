// Liest VMs und Container aus Proxmox, nur mit GET-Anfragen.
import https from "node:https";
import tls from "node:tls";
import net from "node:net";
import { UserError } from "./store.js";
import { normalizeMac } from "../shared/ip.js";

const unreachable = (host) => new UserError(`Proxmox ist unter ${host} nicht erreichbar.`, 502);

// Proxmox hat ab Werk ein selbst erstelltes Zertifikat. Deshalb bestätigt der Nutzer
// einmal den Fingerabdruck, und der Token geht nur an genau dieses Zertifikat.
export const fingerprint = (host, port) => new Promise((ok, no) => {
  const s = tls.connect({ host, port, rejectUnauthorized: false, timeout: 8000, ...(net.isIP(host) ? {} : { servername: host }) }, () => { const f = s.getPeerCertificate().fingerprint256; s.destroy(); f ? ok(f) : no(unreachable(host)); });
  s.on("timeout", () => s.destroy(new Error("timeout"))); s.on("error", () => no(unreachable(host)));
});

function get({ host, port, token, pin }, path) {
  return new Promise((ok, no) => {
    const req = https.request({ host, port, path: `/api2/json${path}`, headers: { Authorization: `PVEAPIToken=${token}` }, rejectUnauthorized: false, agent: false, timeout: 15000 }, (res) => {
      const chunks = []; res.on("data", (c) => chunks.push(c)); res.on("error", no);
      res.on("end", () => {
        if (res.statusCode === 401) return no(new UserError("Proxmox lehnt den API-Token ab.", 502));
        if (res.statusCode === 403) return no(new UserError("Dem API-Token fehlt das Recht PVEAuditor.", 502));
        if (res.statusCode !== 200) return no(new UserError(`Proxmox antwortet mit Fehler ${res.statusCode}.`, 502));
        try { ok(JSON.parse(Buffer.concat(chunks).toString("utf8")).data); } catch { no(new UserError("Unerwartete Antwort von Proxmox.", 502)); }
      });
    });
    // Erst nach geprüftem Zertifikat wird überhaupt etwas gesendet
    req.on("socket", (s) => s.once("secureConnect", () => (s.getPeerCertificate().fingerprint256 === pin ? req.end() : req.destroy(new UserError("Das Zertifikat hat sich geändert.", 502)))));
    req.on("timeout", () => req.destroy(new Error("timeout")));
    req.on("error", (e) => no(e instanceof UserError ? e : unreachable(host)));
  });
}

const gb = (n) => (n ? Math.round((n / 1073741824) * 10) / 10 : null);
export async function fetchGuests(opts) {
  const list = (await get(opts, "/cluster/resources?type=vm")).filter((v) => !v.template);
  const out = [];
  for (const v of list) {
    let conf = {};
    try { conf = await get(opts, `/nodes/${encodeURIComponent(v.node)}/${v.type === "lxc" ? "lxc" : "qemu"}/${Number(v.vmid)}/config`); } catch { /* ohne Details weitermachen */ }
    const macs = Object.entries(conf).filter(([k]) => /^net\d+$/.test(k)).map(([, c]) => normalizeMac(/([0-9a-f]{2}(?::[0-9a-f]{2}){5})/i.exec(c)?.[1])).filter(Boolean);
    out.push({ vmid: String(v.vmid), name: String(v.name || `VM ${v.vmid}`).slice(0, 200), node: String(v.node), kind: v.type === "lxc" ? "LXC" : "VM", state: v.status === "running" ? "läuft" : "gestoppt", cores: v.maxcpu ?? null, ram: gb(v.maxmem), disk: gb(v.maxdisk), os: conf.ostype ? String(conf.ostype) : null, macs });
  }
  return out;
}

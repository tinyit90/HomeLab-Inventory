// Liest die Geräteliste einer FRITZ!Box über TR-064 (nur lesend).
import http from "node:http";
import crypto from "node:crypto";
import { normalizeIp, normalizeMac } from "../shared/ip.js";

const PORT = 49000;
const md5 = (s) => crypto.createHash("md5").update(s).digest("hex");

export class FritzError extends Error {}

function request({ host, port, path, method = "GET", headers = {}, body }) {
  return new Promise((resolve, reject) => {
    const req = http.request({ host, port, path, method, headers, timeout: 10000 }, (res) => {
      const chunks = [];
      res.on("data", (c) => chunks.push(c));
      res.on("end", () => resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks).toString("utf8") }));
      res.on("error", reject);
    });
    req.on("timeout", () => req.destroy(new Error("timeout")));
    req.on("error", reject);
    if (body) req.write(body);
    req.end();
  });
}

function digestHeader(challenge, { user, password, method, path }) {
  const get = (k) => new RegExp(`${k}="?([^",]+)"?`, "i").exec(challenge)?.[1];
  const realm = get("realm"), nonce = get("nonce");
  const cnonce = crypto.randomBytes(8).toString("hex"), nc = "00000001";
  const ha1 = md5(`${user}:${realm}:${password}`), ha2 = md5(`${method}:${path}`);
  const response = md5(`${ha1}:${nonce}:${nc}:${cnonce}:auth:${ha2}`);
  return `Digest username="${user}", realm="${realm}", nonce="${nonce}", uri="${path}", algorithm=MD5, qop=auth, nc=${nc}, cnonce="${cnonce}", response="${response}"`;
}

async function soap(opts, controlPath, service, action) {
  const body = `<?xml version="1.0" encoding="utf-8"?><s:Envelope s:encodingStyle="http://schemas.xmlsoap.org/soap/encoding/" xmlns:s="http://schemas.xmlsoap.org/soap/envelope/"><s:Body><u:${action} xmlns:u="${service}"/></s:Body></s:Envelope>`;
  const headers = { "Content-Type": 'text/xml; charset="utf-8"', SOAPAction: `${service}#${action}`, "Content-Length": Buffer.byteLength(body) };
  const req = { host: opts.host, port: opts.port, path: controlPath, method: "POST", headers, body };
  let res = await request(req);
  if (res.status === 401 && res.headers["www-authenticate"]) {
    headers.Authorization = digestHeader(res.headers["www-authenticate"], { ...opts, method: "POST", path: controlPath });
    res = await request(req);
  }
  if (res.status === 401) throw new FritzError("Die FRITZ!Box lehnt Benutzername oder Passwort ab.");
  if (res.status !== 200) throw new FritzError(`Die FRITZ!Box antwortet mit Fehler ${res.status}. Hat der Benutzer das Recht „FRITZ!Box Einstellungen“?`);
  return res.body;
}

const decode = (s) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'")
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n))).replace(/&amp;/g, "&");
const tag = (xml, name) => {
  const m = new RegExp(`<${name}>([\\s\\S]*?)</${name}>`).exec(xml);
  return m ? decode(m[1]).trim() : "";
};

export function parseHostList(xml) {
  return [...xml.matchAll(/<Item>([\s\S]*?)<\/Item>/g)].map(([, item]) => ({
    ip: normalizeIp(tag(item, "IPAddress")),
    mac: normalizeMac(tag(item, "MACAddress")),
    name: tag(item, "X_AVM-DE_FriendlyName") || tag(item, "HostName"),
    active: tag(item, "Active") === "1",
    label: { Ethernet: "LAN", "802.11": "WLAN" }[tag(item, "InterfaceType")] || "",
  })).filter((h) => h.mac);
}

export async function fetchHosts({ host, user, password, port = PORT }) {
  const opts = { host, user, password, port };
  try {
    const hosts = "urn:dslforum-org:service:Hosts:1";
    const xml = await soap(opts, "/upnp/control/hosts", hosts, "X_AVM-DE_GetHostListPath");
    const path = tag(xml, "NewX_AVM-DE_HostListPath");
    if (!path.startsWith("/")) throw new FritzError("Die FRITZ!Box liefert keine Geräteliste.");
    const list = await request({ host, port, path });
    if (list.status !== 200) throw new FritzError("Die Geräteliste konnte nicht geladen werden.");
    return parseHostList(list.body);
  } catch (e) {
    if (e instanceof FritzError) throw e;
    throw new FritzError(`Die FRITZ!Box ${host} ist vom Server aus nicht erreichbar. Ist „Zugriff für Anwendungen zulassen“ aktiv und liegt sie im selben oder einem verbundenen Netz?`);
  }
}

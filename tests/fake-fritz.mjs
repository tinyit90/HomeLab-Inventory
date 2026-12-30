// Nachgebaute FRITZ!Box für Tests. Direkt gestartet lauscht sie auf Port 49000.
import http from "node:http";
import crypto from "node:crypto";
import { pathToFileURL } from "node:url";

const md5 = (s) => crypto.createHash("md5").update(s).digest("hex");
const HOSTS = [
  ["proxmox &amp; co", "192.168.178.10", "52:54:00:AA:00:10", 1, "Ethernet"],
  ["zyxel-keller", "192.168.178.3", "52:54:00:AA:00:03", 1, "Ethernet"],
  ["fritz.repeater-flur", "192.168.178.5", "52:54:00:AA:00:05", 1, "802.11"],
  ["fritz.repeater-og", "192.168.178.6", "52:54:00:AA:00:06", 1, "802.11"],
  ["kamera-haustuer", "192.168.178.41", "52:54:00:AA:00:41", 1, "802.11"],
  ["kamera-garten", "192.168.178.42", "52:54:00:AA:00:42", 0, "802.11"],
  ["drucker", "192.168.178.60", "52:54:00:AA:00:60", 1, "Ethernet"],
  ["gast-handy", "192.168.179.20", "52:54:00:AA:00:20", 1, "802.11"],
  ["altes-tablet", "", "52:54:00:AA:00:77", 0, ""],
];

export function startFritz({ port = 49000, user = "hauslab", password = "geheim", hosts = HOSTS } = {}) {
  const nonce = crypto.randomBytes(8).toString("hex"), realm = "HTTPS Access", sid = "0123456789abcdef";
  const server = http.createServer((req, res) => {
    if (req.method === "POST" && req.url === "/upnp/control/hosts") {
      const get = (k) => new RegExp(`${k}="?([^",]+)"?`).exec(req.headers.authorization || "")?.[1];
      const want = md5(`${md5(`${user}:${realm}:${password}`)}:${nonce}:${get("nc")}:${get("cnonce")}:auth:${md5(`POST:${req.url}`)}`);
      if (get("response") !== want) return res.writeHead(401, { "WWW-Authenticate": `Digest realm="${realm}",nonce="${nonce}",algorithm=MD5,qop="auth"` }).end();
      return res.writeHead(200).end(`<s:Envelope><s:Body><NewX_AVM-DE_HostListPath>/devicehostlist.lua?sid=${sid}</NewX_AVM-DE_HostListPath></s:Body></s:Envelope>`);
    }
    if (req.url === `/devicehostlist.lua?sid=${sid}`) {
      const items = hosts.map(([n, ip, mac, a, i], x) => `<Item><Index>${x + 1}</Index><IPAddress>${ip}</IPAddress><MACAddress>${mac}</MACAddress><Active>${a}</Active><HostName>${n}</HostName><InterfaceType>${i}</InterfaceType><X_AVM-DE_FriendlyName>${n}</X_AVM-DE_FriendlyName></Item>`);
      return res.writeHead(200).end(`<?xml version="1.0"?><List>${items.join("")}</List>`);
    }
    res.writeHead(404).end();
  });
  return new Promise((ok) => server.listen(port, "0.0.0.0", () => ok(server)));
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) { await startFritz(); console.log("Test-FRITZ!Box auf Port 49000"); }

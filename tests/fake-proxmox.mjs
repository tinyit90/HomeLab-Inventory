// Nachgebautes Proxmox mit selbst erstelltem Zertifikat. Direkt gestartet lauscht es auf Port 8006.
import https from "node:https";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { pathToFileURL } from "node:url";

const GB = 1073741824, TOKEN = "PVEAPIToken=hauslab@pve!lesen=11111111-2222-3333-4444-555555555555";
const DATA = {
  "/api2/json/cluster/resources?type=vm": [
    { vmid: 104, name: "tafelmeister", node: "pve1", type: "lxc", status: "running", maxcpu: 2, maxmem: 2 * GB, maxdisk: 16 * GB },
    { vmid: 110, name: "paperless", node: "pve1", type: "qemu", status: "stopped", maxcpu: 4, maxmem: 8 * GB, maxdisk: 64 * GB },
    { vmid: 900, name: "debian-vorlage", node: "pve1", type: "qemu", status: "stopped", template: 1 }],
  "/api2/json/nodes/pve1/lxc/104/config": { ostype: "debian", net0: "name=eth0,bridge=vmbr0,hwaddr=BC:24:11:00:01:04,ip=dhcp,type=veth" },
  "/api2/json/nodes/pve1/qemu/110/config": { ostype: "l26", net0: "virtio=BC:24:11:00:01:10,bridge=vmbr0" },
};
export async function startProxmox(port = 8006) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "pve-")), key = path.join(dir, "k"), cert = path.join(dir, "c");
  execFileSync("openssl", ["req", "-x509", "-newkey", "rsa:2048", "-nodes", "-keyout", key, "-out", cert, "-days", "2", "-subj", "/CN=pve1"], { stdio: "ignore" });
  const requests = [], server = https.createServer({ key: fs.readFileSync(key), cert: fs.readFileSync(cert) }, (req, res) => {
    requests.push(req.url);
    if (req.headers.authorization !== TOKEN) return res.writeHead(401).end();
    const data = DATA[req.url];
    data ? res.writeHead(200, { "Content-Type": "application/json" }).end(JSON.stringify({ data })) : res.writeHead(404).end();
  });
  fs.rmSync(dir, { recursive: true }); server.requests = requests;
  await new Promise((ok) => server.listen(port, "0.0.0.0", ok));
  return server;
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) { await startProxmox(); console.log("Test-Proxmox auf Port 8006"); }

// Prüft, welche Geräte antworten: erst Ping, sonst ein paar übliche Ports.
import { execFile } from "node:child_process";
import net from "node:net";
import { isPrivateIp } from "../shared/ip.js";

const PORTS = [80, 443, 22, 8006, 445, 554, 9100, 53];
const ping = (ip) => new Promise((ok) => execFile("ping", ["-c", "1", "-W", "2", ip], { timeout: 4000 }, (e) => ok(!e)));
// Auch eine abgelehnte Verbindung beweist, dass das Gerät da ist
export const knock = (ip, port) => new Promise((ok) => {
  const s = net.connect({ host: ip, port, timeout: 1500 }), end = (v) => { s.destroy(); ok(v); };
  s.on("connect", () => end(true)); s.on("timeout", () => end(false)); s.on("error", (e) => end(e.code === "ECONNREFUSED"));
});
export const isOnline = async (ip) => (await ping(ip)) || (await Promise.all(PORTS.map((p) => knock(ip, p)))).some(Boolean);

export function createMonitor(db, check = isOnline) {
  const state = new Map(); let running = null, at = null;
  async function round() {
    const list = db.all("SELECT a.id, a.ip FROM addresses a JOIN networks n ON n.id = a.network_id WHERE n.monitor = 1 AND a.ip IS NOT NULL").filter((a) => isPrivateIp(a.ip));
    const queue = [...list], seen = new Set(list.map((a) => a.id));
    await Promise.all(Array.from({ length: 16 }, async () => {
      for (let a; (a = queue.pop());) {
        const online = await check(a.ip);
        state.set(a.id, online);
        if (online) db.run("UPDATE addresses SET last_seen = ? WHERE id = ? AND ip = ?", new Date().toISOString(), a.id, a.ip);
      }
    }));
    for (const id of state.keys()) if (!seen.has(id)) state.delete(id);
    at = new Date().toISOString();
  }
  const run = () => (running ||= round().catch((e) => console.error("Online-Prüfung:", e.message)).finally(() => { running = null; }));
  return { run, get: () => ({ at, online: Object.fromEntries(state) }), start() { run(); setInterval(run, 300000).unref(); } };
}

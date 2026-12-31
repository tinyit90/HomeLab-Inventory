// Handy-Nachrichten über ntfy (https://ntfy.sh oder eigener Server)
import { dueList, isoToday } from "../shared/due.js";
import { UserError } from "./store.js";

export async function send(cfg, { title, message, click }) {
  let r;
  try {
    r = await fetch(cfg.server, { method: "POST", redirect: "manual", signal: AbortSignal.timeout(15000),
      headers: { "Content-Type": "application/json", ...(cfg.token ? { Authorization: `Bearer ${cfg.token}` } : {}) },
      body: JSON.stringify({ topic: cfg.topic, title, message, tags: ["house"], ...(click ? { click } : {}) }) });
  } catch { throw new UserError(`${cfg.server} ist nicht erreichbar.`, 502); }
  if (r.status === 401 || r.status === 403) throw new UserError("ntfy lehnt den Zugang ab. Prüfe Thema und Zugangstoken.", 502);
  if (!r.ok) throw new UserError(`ntfy antwortet mit Fehler ${r.status}.`, 502);
}

// Schickt höchstens eine Sammelnachricht am Tag. Jede Erinnerungsstufe kommt genau einmal.
export async function remind({ db, store, today = isoToday() }) {
  const cfg = store.setting("notify");
  if (!cfg?.enabled) return 0;
  const fresh = [];
  for (const d of dueList(store.loadAll(), today)) {
    const step = Math.min(...d.remind.filter((n) => d.left <= n));
    if (Number.isFinite(step) && !db.get("SELECT 1 FROM sent WHERE id = ?", `${d.id}:${step}`)) fresh.push({ ...d, step });
  }
  if (!fresh.length) return 0;
  await send(cfg, { title: fresh.length === 1 ? "HausLab erinnert dich" : `HausLab: ${fresh.length} Erinnerungen`, message: fresh.slice(0, 15).map((d) => `${d.item.name}: ${d.text}`).join("\n") + (fresh.length > 15 ? `\n… und ${fresh.length - 15} weitere` : ""), click: cfg.app });
  for (const d of fresh) db.run("INSERT OR IGNORE INTO sent (id, at) VALUES (?, ?)", `${d.id}:${d.step}`, today);
  return fresh.length;
}

// Ab 9 Uhr, bei einem Fehler wird es alle 10 Minuten noch einmal versucht.
export function startReminders(ctx) {
  let done = "";
  const tick = async () => {
    const today = isoToday();
    if (done === today || new Date().getHours() < 9) return;
    try { await remind({ ...ctx, today }); done = today; } catch (e) { console.error("Nachricht nicht gesendet:", e.message); }
  };
  tick(); setInterval(tick, 600000).unref();
}

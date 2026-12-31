// Alles mit einem Termin: Garantien, Kündigungsfristen, Lizenzen, Rückgaben, Wartung.
// Übersicht und Handy-Nachrichten benutzen dieselbe Liste.
import { aboDates } from "./abo.js";
import { TYPES } from "./catalog.js";

export const isoToday = () => new Date().toLocaleDateString("sv-SE");
export const daysTo = (date, today = isoToday()) => Math.round((Date.parse(date) - Date.parse(today)) / 864e5);
export const addDays = (date, n) => new Date(Date.parse(date) + n * 864e5).toISOString().slice(0, 10);
const day = (s) => s.split("-").reverse().join(".");

// Stand einer Wartungsaufgabe: nach Tagen, nach Druckstunden oder beides
export function taskState(task, prints, today = isoToday()) {
  const date = task.every_days ? addDays(task.last_done, task.every_days) : null;
  const hours = task.every_hours ? prints.filter((p) => p.printer_id === task.item_id && p.printed_at > task.last_done).reduce((n, p) => n + (p.minutes || 0), 0) / 60 : null;
  const over = hours != null && hours >= task.every_hours;
  return { date, hours, due: over || (date != null && date <= today) };
}

// window: wie viele Tage im Voraus, remind: an welchen Tagen vorher eine Nachricht kommt
export function dueList(data, today = isoToday()) {
  const out = [], add = (item, kind, date, text, window, remind) => { const left = daysTo(date, today); if (left <= window && left >= -30) out.push({ id: `${kind}:${item.id}:${date}`, item, kind, date, left, text, remind }); };
  for (const i of data.items) {
    if (["verkauft", "wunsch", "geplant"].includes(i.status)) continue;
    if (i.warranty_until && i.warranty_until >= today) add(i, "garantie", i.warranty_until, `Garantie endet am ${day(i.warranty_until)}`, 90, [30, 7]);
    if (i.lent_to && i.lent_until) { const left = daysTo(i.lent_until, today); if (left <= 7) out.push({ id: `verliehen:${i.id}:${i.lent_until}`, item: i, kind: "verliehen", date: i.lent_until, left, text: `Rückgabe von ${i.lent_to} am ${day(i.lent_until)}`, remind: [0] }); }
    if (i.type !== "software") continue;
    const { expires, cancel_by } = aboDates(i, today), s = i.specs, abo = s.license === "Abo", gone = s.cancelled === "ja";
    if (cancel_by && !gone && cancel_by >= today) add(i, "kuendigen", cancel_by, `Kündigen bis zum ${day(cancel_by)}`, 60, [30, 7, 1]);
    // Monatliche Abos verlängern sich ständig, das wäre nur Lärm
    if (expires && !(abo && !gone && s.interval === "monatlich")) add(i, "ablauf", expires, `${abo ? (gone ? "Abo endet" : "Abo verlängert sich") : "Lizenz läuft ab"} am ${day(expires)}`, 60, abo && !gone ? [] : [30, 7]);
  }
  for (const t of data.tasks || []) {
    const item = data.items.find((i) => i.id === t.item_id), s = taskState(t, data.prints || [], today);
    if (!item || ["verkauft", "wunsch", "geplant"].includes(item.status) || !(s.due || (s.date && daysTo(s.date, today) <= 7))) continue;
    out.push({ id: `wartung:${t.id}:${t.last_done}`, item, kind: "wartung", date: s.due ? (s.date && s.date < today ? s.date : today) : s.date, left: s.due ? Math.min(0, s.date ? daysTo(s.date, today) : 0) : daysTo(s.date, today), text: `Wartung: ${t.name}`, remind: [0] });
  }
  return out.filter((x) => TYPES[x.item.type]).sort((a, b) => a.date.localeCompare(b.date));
}

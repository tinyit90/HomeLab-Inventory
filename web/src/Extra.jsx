import React, { useState } from "react";
import { Check, Pencil, Plus, Trash2 } from "lucide-react";
import { CONDITIONS, summary, TYPES } from "../../shared/catalog.js";
import { daysTo, taskState } from "../../shared/due.js";
import { usesPower, yearlyKwh } from "../../shared/power.js";
import { api, CopyText, day, Dialog, Empty, Err, eur, Field, go, Head, ItemRow, SaveButtons, useAction, useApp } from "./ui.jsx";

const today = () => new Date().toLocaleDateString("sv-SE");
export const KWH = 0.35;

/* ---------- Verleihen ---------- */
export function LendDialog({ item, onClose }) {
  const { data, say } = useApp(), { run, err, busy } = useAction(), [f, setF] = useState({ lent_to: "", lent_at: today(), lent_until: "" }), on = (k) => (e) => setF({ ...f, [k]: e.target.value });
  return <Dialog title={`${item.name} verleihen`} onClose={onClose} onSubmit={async () => { if (await run(() => api("PATCH", `/items/${item.id}`, f))) { say("Eingetragen"); onClose(); } }} footer={<SaveButtons onClose={onClose} busy={busy} />}>
    <Field label="An wen? *"><input autoFocus required value={f.lent_to} onChange={on("lent_to")} list="leute" /></Field><datalist id="leute">{[...new Set(data.items.map((i) => i.lent_to).filter(Boolean))].map((n) => <option key={n} value={n} />)}</datalist>
    <div className="cols"><Field label="Seit"><input type="date" value={f.lent_at} onChange={on("lent_at")} /></Field><Field label="Zurück bis (wenn abgemacht)"><input type="date" value={f.lent_until} onChange={on("lent_until")} /></Field></div><Err>{err}</Err></Dialog>;
}
export function LentPage({ tabs }) {
  const { data, say } = useApp(), { run, err } = useAction(), list = data.items.filter((i) => i.lent_to).sort((a, b) => (a.lent_until || "9").localeCompare(b.lent_until || "9"));
  return <><Head title="Verliehen" sub="Wer hat was, und seit wann?" />{tabs}<Err>{err}</Err>{list.length ? <div className="card list">{list.map((i) => { const late = i.lent_until && daysTo(i.lent_until) < 0; return <div key={i.id} className="wrap"><div className="grow" style={{ minWidth: 180 }}><button className="link" onClick={() => go(`/eintrag/${i.id}`)}>{i.name}</button><div className="small mute any">{i.lent_to}, seit {day(i.lent_at)}{i.lent_until && `, zurück bis ${day(i.lent_until)}`}</div></div>{late && <span className="chip red">überfällig</span>}<button className="btn sm" onClick={() => run(() => api("PATCH", `/items/${i.id}`, { lent_to: "" })).then((r) => r && say("Wieder da"))}><Check size={16} />Ist zurück</button></div>; })}</div> : <Empty title="Gerade ist nichts verliehen">Zum Verleihen öffnest du ein Gerät und klickst auf „Verleihen“.</Empty>}</>;
}

/* ---------- Verkaufen ---------- */
// Private Angaben gehören nicht in eine Anzeige
const PRIVATE = ["number", "content", "ssid", "hub", "platform", "saved", "account", "key_ref", "vmid", "state"];
function adText(data, i) {
  const parts = data.items.filter((p) => p.parent_id === i.id && TYPES[p.type].part), full = [i.brand, i.model].filter(Boolean).join(" "), name = full && !i.name.toLowerCase().includes((i.model || i.brand).toLowerCase()) ? `${i.name} (${full})` : i.name;
  const specs = TYPES[i.type].fields.filter((x) => !PRIVATE.includes(x.key) && x.type !== "date" && i.specs[x.key] != null && [i.specs[x.key]].flat().length).map((x) => `- ${x.label}: ${[i.specs[x.key]].flat().join(", ")}${x.unit ? ` ${x.unit}` : ""}`);
  const year = i.bought_at?.slice(0, 4) || i.year, receipt = data.files.some((f) => f.item_id === i.id && f.kind === "rechnung"), warranty = i.warranty_until && daysTo(i.warranty_until) > 0;
  const state = { ok: "Funktioniert einwandfrei.", teils: "Funktioniert nur teilweise. Was genau: ", unbekannt: "Ungetestet, daher als Bastlerware.", kaputt: "Defekt, für Bastler oder als Ersatzteil." }[i.condition] || (i.status === "defekt" ? "Defekt, für Bastler oder als Ersatzteil." : "Zustand: ");
  return { title: `${name}${parts.length ? " (Selbstbau-PC)" : ""}`.slice(0, 65), body: [`Verkaufe ${name}${year ? `, von ${i.year && !i.bought_at ? "ca. " : ""}${year}` : ""}.`, "", state, ...(specs.length ? ["", "Daten:", ...specs] : []), ...(parts.length ? ["", "Eingebaut:", ...parts.map((p) => `- ${TYPES[p.type].label}: ${p.name}${summary(p) ? ` (${summary(p)})` : ""}`)] : []), "", ...(receipt ? ["Rechnung ist vorhanden."] : []), ...(warranty ? [`Garantie bis ${day(i.warranty_until)}.`] : []), "Abholung oder Versand möglich.", "", "Privatverkauf. Die Sachmängelhaftung ist ausgeschlossen."].join("\n") };
}
const ERASE = ["drive", "pc", "laptop", "handy", "tablet", "server"];
export function SellDialog({ item, onClose }) {
  const { data, say } = useApp(), { run, err, busy } = useAction(), [f, setF] = useState(() => ({ ...adText(data, item), price: "" })), text = f.body + (f.price ? `\n\nPreis: ${f.price} €` : "");
  const sold = () => confirm(`„${item.name}“ als verkauft markieren?`) && run(() => api("PATCH", `/items/${item.id}`, { status: "verkauft" })).then((r) => { if (r) { say("Als verkauft markiert"); onClose(); } });
  return <Dialog title="Verkaufsanzeige" onClose={onClose} footer={<><button className="btn bare" disabled={busy} onClick={sold}>Ist verkauft</button><button className="btn main" onClick={onClose}>Fertig</button></>}>
    {ERASE.includes(item.type) && <div className="note blue">Lösche vorher alle Daten sicher und melde dich von deinen Konten ab.</div>}
    <Field label="Titel"><input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></Field><CopyText text={f.title} label="Titel kopieren" />
    <Field label="Preis (€)" hint={item.price != null ? `Neupreis war ${eur(item.price)}.` : ""}><input inputMode="decimal" value={f.price} onChange={(e) => setF({ ...f, price: e.target.value })} /></Field>
    <Field label="Text" hint="Seriennummer und Notizen stehen absichtlich nicht drin. Lies den Text vor dem Einstellen noch einmal durch, auch den Satz zur Haftung."><textarea rows={14} value={f.body} onChange={(e) => setF({ ...f, body: e.target.value })} /></Field><CopyText text={text} label="Text kopieren" /><Err>{err}</Err></Dialog>;
}

/* ---------- Wartung ---------- */
const IDEAS = { drucker3d: ["Achsen reinigen und schmieren", "Düse reinigen", "Düse wechseln", "Druckplatte abwaschen", "Riemen prüfen", "Lüfter entstauben"], pc: ["Staub entfernen", "Wärmeleitpaste erneuern"], server: ["Staub entfernen", "Backup testen", "Updates einspielen"], fritz: ["Einstellungen sichern", "FRITZ!OS prüfen"], kamera: ["Linse putzen", "Akku laden"], drucker: ["Druckkopf reinigen"] };
export function TaskDialog({ initial, onClose }) {
  const { data } = useApp(), { run, err, busy } = useAction(), [f, setF] = useState({ name: "", every_days: "", every_hours: "", last_done: today(), item_id: "", ...Object.fromEntries(Object.entries(initial).map(([k, v]) => [k, v ?? ""])) }), on = (k) => (e) => setF({ ...f, [k]: e.target.value }), item = data.items.find((i) => i.id === f.item_id);
  const save = async () => (await run(() => (f.id ? api("PATCH", `/tasks/${f.id}`, f) : api("POST", "/tasks", f)))) && onClose();
  const del = async () => confirm(`„${f.name}“ löschen?`) && (await run(() => api("DELETE", `/tasks/${f.id}`))) && onClose();
  return <Dialog title={f.id ? "Wartung bearbeiten" : "Wartung eintragen"} onClose={onClose} onSubmit={save} footer={<>{f.id && <button type="button" className="btn bare danger" style={{ marginRight: "auto" }} onClick={del}>Löschen</button>}<SaveButtons onClose={onClose} busy={busy} /></>}>
    {!initial.item_id && <Field label="Drucker *"><select required value={f.item_id} onChange={on("item_id")}><option value="">—</option>{data.items.filter((i) => i.type === "drucker3d").map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}</select></Field>}
    <Field label="Was? *"><input required autoFocus value={f.name} onChange={on("name")} list="ideen" /></Field><datalist id="ideen">{(IDEAS[item?.type] || (initial.item_id ? [] : IDEAS.drucker3d)).map((x) => <option key={x} value={x} />)}</datalist>
    <div className="cols"><Field label="Alle … Tage"><input inputMode="numeric" value={f.every_days} onChange={on("every_days")} /></Field>{(!item || item.type === "drucker3d") && <Field label="Alle … Druckstunden" hint="Gezählt wird aus dem Tagebuch."><input inputMode="decimal" value={f.every_hours} onChange={on("every_hours")} /></Field>}<Field label="Zuletzt erledigt"><input type="date" value={f.last_done} onChange={on("last_done")} /></Field></div>
    <p className="small mute">Sinnvolle Abstände stehen in der Anleitung des Herstellers.</p><Err>{err}</Err></Dialog>;
}
export function TaskList({ tasks, showItem }) {
  const { data, say } = useApp(), { run, err } = useAction(), [edit, setEdit] = useState(null);
  return <><Err>{err}</Err>{tasks.map((t) => { const s = taskState(t, data.prints), left = s.date && daysTo(s.date), item = data.items.find((i) => i.id === t.item_id); return <div key={t.id} className="row between wrap"><div className="grow" style={{ minWidth: 170 }}><div className="strong any">{t.name}{showItem && <span className="mute"> · {item?.name}</span>}</div><div className="small mute">zuletzt {day(t.last_done)}{s.hours != null && ` · ${s.hours.toFixed(1).replace(".", ",")} von ${String(t.every_hours).replace(".", ",")} Druckstunden`}</div></div><span className={"chip " + (s.due ? "red" : left != null && left <= 7 ? "amber" : "green")}>{s.due ? "fällig" : left != null ? `in ${left} ${left === 1 ? "Tag" : "Tagen"}` : "in Ordnung"}</span><span className="row" style={{ gap: 0 }}><button className="btn sm" onClick={() => run(() => api("POST", `/tasks/${t.id}/done`)).then((r) => r && say("Erledigt"))}><Check size={16} />Erledigt</button><button className="ico" aria-label={`${t.name} bearbeiten`} onClick={() => setEdit(t)}><Pencil size={17} /></button></span></div>; })}{edit && <TaskDialog initial={edit} onClose={() => setEdit(null)} />}</>;
}
export function ItemTasks({ item }) {
  const { data } = useApp(), [add, setAdd] = useState(false), tasks = data.tasks.filter((t) => t.item_id === item.id);
  return <section className="card pad stack"><div className="row between"><h2>Wartung</h2><button className="btn sm" onClick={() => setAdd(true)}><Plus size={16} />Aufgabe</button></div>{tasks.length ? <TaskList tasks={tasks} /> : <p className="mute">Nichts geplant.</p>}{add && <TaskDialog initial={{ item_id: item.id }} onClose={() => setAdd(false)} />}</section>;
}

/* ---------- Stromkosten ---------- */
export function PowerPage({ tabs }) {
  const { data, say } = useApp(), { run, err, busy } = useAction(), price = data.kwh_price ?? KWH, [p, setP] = useState(String(price).replace(".", ","));
  const list = data.items.filter(usesPower).map((i) => [i, yearlyKwh(i)]).sort((a, b) => b[1] - a[1]), kwh = list.reduce((n, x) => n + x[1], 0), max = list[0]?.[1] || 1;
  return <><Head title="Stromkosten" sub="Was deine Geräte im Jahr kosten" />{tabs}
    <form className="card pad row wrap between" style={{ alignItems: "end" }} onSubmit={async (e) => { e.preventDefault(); if (await run(() => api("POST", "/settings/power", { price: p }))) say("Strompreis gespeichert"); }}><div><div style={{ fontSize: 28, fontWeight: 700 }}>{eur(kwh * price)}</div><div className="mute">im Jahr, {eur((kwh * price) / 12)} im Monat, {Math.round(kwh).toLocaleString("de-DE")} kWh</div></div><div className="row" style={{ alignItems: "end" }}><Field label="Preis pro kWh (€)"><input style={{ width: 120 }} inputMode="decimal" value={p} onChange={(e) => setP(e.target.value)} /></Field><button className="btn" disabled={busy}>Speichern</button></div></form>
    {data.kwh_price == null && <div className="note blue">Gerechnet wird mit 0,35 € als Platzhalter. Trag deinen Preis aus der Stromrechnung ein.</div>}<Err>{err}</Err>
    {list.length ? <div className="card list">{list.map(([i, k]) => <button key={i.id} onClick={() => go(`/eintrag/${i.id}`)}><span className="grow"><span className="row between"><span className="strong any">{i.name}</span><b>{eur(k * price)}</b></span><span style={{ display: "block", height: 6, borderRadius: 3, background: "var(--soft)", margin: "6px 0" }}><span style={{ display: "block", height: "100%", width: `${Math.max(1, (k / max) * 100)}%`, borderRadius: 3, background: "var(--acc)" }} /></span><span className="small mute">{[i.power_w != null && `${i.power_w} W, ${String(i.power_h ?? 0).replace(".", ",")} Stunden am Tag`, i.standby_w && `Standby ${String(i.standby_w).replace(".", ",")} W`, `${Math.round(k)} kWh`].filter(Boolean).join(" · ")}</span></span></button>)}</div> : <Empty title="Noch keine Werte">Trag bei einem Gerät unter „Bearbeiten“ → „Strom“ den Verbrauch ein. Am genauesten misst du ihn mit einer Steckdose, die den Verbrauch anzeigt.</Empty>}</>;
}

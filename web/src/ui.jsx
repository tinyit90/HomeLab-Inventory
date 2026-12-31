import React, { createContext, useContext, useEffect, useId, useRef, useState } from "react";
import { X, Copy, Check } from "lucide-react";
import { Smartphone, Tablet, Laptop, Monitor, Tv, Disc3, Mouse, Printer, Box, Cctv, Lightbulb, Package, PcCase, Cpu, CircuitBoard, MemoryStick, Gpu, HardDrive, PlugZap, Fan, Server, Puzzle, Router, EthernetPort, Boxes, AppWindow, Cable, Spool, Pipette, Wrench, Layers, Scissors, Hammer } from "lucide-react";
import { TYPES, STATUS } from "../../shared/catalog.js";
import { brandColor } from "../../shared/brands.js";
import { ipToInt } from "../../shared/ip.js";

export const ICONS = { Smartphone, Tablet, Laptop, Monitor, Tv, Disc3, Mouse, Printer, Box, Cctv, Lightbulb, Package, PcCase, Cpu, CircuitBoard, MemoryStick, Gpu, HardDrive, PlugZap, Fan, Server, Puzzle, Router, EthernetPort, Boxes, AppWindow, Cable, Spool, Pipette, Wrench, Layers, Scissors, Hammer };
export const TypeIcon = ({ type, size = 20 }) => { const I = ICONS[TYPES[type]?.icon] || Package; return <I size={size} aria-hidden />; };

export const Ctx = createContext(null);
export const useApp = () => useContext(Ctx);
export const go = (path) => { location.hash = path; };

export async function api(method, url, body, headers = {}) {
  const raw = body instanceof Blob;
  let r;
  try { r = await fetch("/api" + url, { method, headers: { ...(method === "GET" ? {} : { "X-HausLab": "1" }), ...(body && !raw ? { "Content-Type": "application/json" } : {}), ...headers }, body: raw ? body : body && JSON.stringify(body) }); }
  catch { throw new Error("Der Server ist gerade nicht erreichbar."); }
  const d = await r.json().catch(() => ({}));
  if (!r.ok) { if (r.status === 401 && !["/login", "/password"].includes(url)) dispatchEvent(new Event("hauslab-login")); throw new Error(d.error || "Das hat nicht geklappt."); }
  return d;
}

export const eur = (n) => (Number(n) || 0).toLocaleString("de-DE", { style: "currency", currency: "EUR" });
export const day = (s) => (s ? s.slice(0, 10).split("-").reverse().join(".") : "");
export const daysLeft = (s) => Math.round((Date.parse(s) - Date.parse(new Date().toLocaleDateString("sv-SE"))) / 864e5);
export const byIp = (a, b) => (a.ip === b.ip ? 0 : !a.ip ? 1 : !b.ip ? -1 : ipToInt(a.ip) - ipToInt(b.ip));
export const placeOf = (data, id) => { const r = data.rooms.find((x) => x.id === id); return r ? `${data.sites.find((s) => s.id === r.site_id)?.name}, ${r.name}` : ""; };
export const webUrl = (u) => (/^https?:\/\//i.test(u) ? u : "http://" + u);
export const inUse = (i) => !["verkauft", "wunsch", "geplant"].includes(i.status);

const TONE = { aktiv: "green", lager: "blue", geplant: "amber", wunsch: "amber", defekt: "red", verkauft: "" };
export const Status = ({ s }) => <span className={"chip " + TONE[s]}>{STATUS[s]}</span>;
export function Left({ date }) {
  const n = daysLeft(date);
  return <span className={"chip " + (n < 0 ? "" : n <= 30 ? "red" : n <= 90 ? "amber" : "green")}>{n < 0 ? "abgelaufen" : n === 0 ? "heute" : n === 1 ? "noch 1 Tag" : n < 90 ? `noch ${n} Tage` : `bis ${day(date)}`}</span>;
}

// Kopiert auch über http:// im Heimnetz, wo der Browser die Zwischenablage sperrt.
async function toClipboard(text) {
  if (window.isSecureContext && navigator.clipboard) return navigator.clipboard.writeText(text);
  const el = document.createElement("textarea");
  el.value = text; el.style.cssText = "position:fixed;opacity:0";
  (document.querySelector("dialog[open]") || document.body).append(el); el.select();
  const ok = document.execCommand("copy"); el.remove();
  if (!ok) throw new Error();
}
export function CopyText({ text, label }) {
  const [done, setDone] = useState(false);
  if (!text) return null;
  return <button type="button" className={"copy" + (label ? "" : " mono")} title="Kopieren" onClick={async (e) => { e.stopPropagation(); try { await toClipboard(text); setDone(true); setTimeout(() => setDone(false), 1200); } catch { prompt("Zum Kopieren:", text); } }}>{label || text}{done ? <Check size={14} /> : <Copy size={14} />}</button>;
}

export function Dialog({ title, onClose, children, footer, onSubmit }) {
  const ref = useRef(null), id = useId();
  useEffect(() => { const d = ref.current; d.showModal(); return () => d.close(); }, []);
  const inner = <><header className="row between"><h2 id={id}>{title}</h2><button type="button" className="ico" aria-label="Schließen" onClick={onClose}><X size={20} /></button></header><div className="body stack">{children}</div>{footer && <footer>{footer}</footer>}</>;
  return <dialog ref={ref} aria-labelledby={id} onCancel={(e) => { e.preventDefault(); onClose(); }}>{onSubmit ? <form className="dlg" onSubmit={(e) => { e.preventDefault(); e.stopPropagation(); onSubmit(); }}>{inner}</form> : <div className="dlg">{inner}</div>}</dialog>;
}
export const Field = ({ label, hint, children }) => <label className="field"><span>{label}</span>{children}{hint && <span className="small mute" style={{ fontWeight: 400 }}>{hint}</span>}</label>;
export const Err = ({ children }) => (children ? <div className="note red" role="alert">{children}</div> : null);
export const Empty = ({ title, children, action }) => <div className="card empty"><h2>{title}</h2>{children && <p className="mute">{children}</p>}{action}</div>;
export const Head = ({ title, sub, children }) => <div className="row between wrap"><div className="grow" style={{ minWidth: 200 }}><h1 className="any">{title}</h1>{sub && <div className="mute" style={{ marginTop: 3 }}>{sub}</div>}</div><div className="row wrap">{children}</div></div>;

// Führt eine Server-Aktion aus, zeigt Fehler und lädt danach die Daten neu.
export function useAction() {
  const { reload } = useApp();
  const [err, setErr] = useState(""), [busy, setBusy] = useState(false);
  const run = async (fn) => {
    setErr(""); setBusy(true);
    try { const r = await fn(); await reload(); return r ?? true; } catch (e) { setErr(e.message); return null; } finally { setBusy(false); }
  };
  return { run, err, busy, setErr };
}
export const SaveButtons = ({ onClose, busy, label = "Speichern" }) => <><button type="button" className="btn bare" onClick={onClose}>Abbrechen</button><button className="btn main" disabled={busy}>{busy ? "Bitte warten…" : label}</button></>;

export function Brand({ name }) {
  const { data } = useApp();
  return name ? <span className="chip brandchip"><i style={{ background: brandColor(name, data.brands) }} />{name}</span> : null;
}
// true = online, false = keine Antwort, null = wird nicht geprüft
export function onlineOf(data, online, itemId) {
  const l = data.addresses.filter((a) => a.item_id === itemId && online?.[a.id] !== undefined);
  return l.length ? l.some((a) => online[a.id]) : null;
}
export function Dot({ on, text }) {
  return on == null ? null : <span className="row small mute" style={{ gap: 6, display: "inline-flex" }} title={on ? "online" : "keine Antwort"}><i className={"dot " + (on ? "on" : "off")} role="img" aria-label={on ? "online" : "keine Antwort"} />{text && (on ? "online" : "keine Antwort")}</span>;
}
export function ItemRow({ item, sub, right }) {
  const { data, online } = useApp();
  return <button onClick={() => go(`/eintrag/${item.id}`)}><span className="tile"><TypeIcon type={item.type} /></span><span className="grow"><span className="strong any">{item.name}</span> <Brand name={item.brand} /> <Dot on={onlineOf(data, online, item.id)} />{item.lent_to && <span className="chip amber">bei {item.lent_to}</span>}{sub && <span className="mute small any" style={{ display: "block" }}>{sub}</span>}</span>{right}</button>;
}
export function ItemSelect({ value, onChange, items, empty = "—" }) {
  return <select value={value || ""} onChange={(e) => onChange(e.target.value)}><option value="">{empty}</option>{Object.keys(TYPES).map((t) => { const l = items.filter((i) => i.type === t); return l.length > 0 && <optgroup key={t} label={TYPES[t].plural}>{l.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}</optgroup>; })}</select>;
}
export function ItemPicks({ value, onChange, items }) {
  const [q, setQ] = useState("");
  const toggle = (id) => onChange(value.includes(id) ? value.filter((x) => x !== id) : [...value, id]);
  const list = items.filter((i) => value.includes(i.id) || (q ? i.name.toLowerCase().includes(q.toLowerCase()) : items.length <= 12)).slice(0, 40);
  return <div className="stack" style={{ gap: 8 }}>{items.length > 12 && <input aria-label="Eintrag suchen" placeholder="Suchen…" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === "Enter" && e.preventDefault()} />}<div className="row wrap" style={{ gap: 6 }}>{list.map((i) => <button type="button" key={i.id} className="tab" aria-pressed={value.includes(i.id)} onClick={() => toggle(i.id)}>{i.name}</button>)}</div></div>;
}

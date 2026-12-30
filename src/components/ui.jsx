"use client";
import React, { useState } from "react";
import { Boxes, Box, Cpu, Printer, MonitorSmartphone, Network, ScanLine, Server, Layers, X, Eye, EyeOff, Pencil, Trash2, Search, Copy, Check, AlertTriangle } from "lucide-react";

/* ---------- Helfer ---------- */
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
export const eur = (n) => (Number(n) || 0).toLocaleString("de-DE", { style: "currency", currency: "EUR" });
export const daysUntil = (iso) => { if (!iso) return null; return Math.ceil((new Date(iso) - new Date()) / 86400000); };
export const ICONS = { pc: Cpu, printer: Printer, peripherie: MonitorSmartphone, tv: MonitorSmartphone, network: Network, smarthome: Boxes, camera: ScanLine, phone: MonitorSmartphone, server: Server, vm: Layers, box: Box };
export const roleLabel = (r) => ({ admin: "Administrator", standard: "Standard-Benutzer", guest: "Gast (nur Lesen)" }[r] || r);

/* ---------- UI-Bausteine ---------- */
export function Modal({ title, onClose, children, wide }) {
  return (
    <div className="overlay screen-only" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" style={wide ? { maxWidth: 720 } : {}}>
        <div className="row" style={{ justifyContent: "space-between", padding: "16px 20px", borderBottom: "1px solid var(--bd)" }}>
          <h2 style={{ fontSize: 18 }}>{title}</h2>
          <button className="btn-ghost" onClick={onClose} style={{ padding: 6, borderRadius: 8 }}><X size={18} /></button>
        </div>
        <div className="scroll" style={{ padding: 20, maxHeight: "70vh", overflow: "auto" }}>{children}</div>
      </div>
    </div>
  );
}
export const Field = ({ label, children }) => (<div><label>{label}</label>{children}</div>);
export const G2 = ({ children }) => <div className="grid" style={{ gridTemplateColumns: "1fr 1fr" }}>{children}</div>;
export function BrandBadge({ brand, brands }) {
  const b = brands.find((x) => x.n === brand);
  if (!brand) return <span style={{ color: "var(--dim)" }}>—</span>;
  return <span className="brandbadge" style={{ background: b?.c || "#2a3744", color: b?.t || "#fff" }}>{brand}</span>;
}
export function Empty({ icon: Ico, text, hint }) {
  return (
    <div style={{ textAlign: "center", padding: "54px 20px", color: "var(--mut)" }}>
      <Ico size={40} style={{ opacity: .35, marginBottom: 12 }} />
      <div style={{ fontWeight: 700, color: "var(--tx)" }}>{text}</div>
      {hint && <div style={{ fontSize: 12.5, marginTop: 5 }}>{hint}</div>}
    </div>
  );
}
export function PwField({ value, onChange, placeholder }) {
  const [show, setShow] = useState(false);
  return (
    <div style={{ position: "relative" }}>
      <input type={show ? "text" : "password"} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} style={{ paddingRight: 38 }} />
      <button type="button" className="btn-ghost" onClick={() => setShow(!show)} style={{ position: "absolute", right: 4, top: 4, padding: 6, borderRadius: 8 }}>{show ? <EyeOff size={15} /> : <Eye size={15} />}</button>
    </div>
  );
}
export function CredPeek({ user, pass }) {
  const [s, setS] = useState(false);
  return <button className="chip" style={{ color: "var(--acc2)", borderColor: "var(--acc2)" }} onClick={() => setS(!s)}>{s ? <EyeOff size={11} /> : <Eye size={11} />}{s ? `${user} / ${pass}` : user}</button>;
}
export function SectionHead({ title, sub, icon, action }) {
  return (
    <div className="row" style={{ justifyContent: "space-between", marginBottom: 18, flexWrap: "wrap", gap: 12 }}>
      <div className="row" style={{ gap: 12 }}>
        {icon && <div style={{ width: 46, height: 46, borderRadius: 13, background: "var(--bg3)", border: "1px solid var(--bd)", display: "grid", placeItems: "center" }}>{icon}</div>}
        <div><h1 style={{ fontSize: 24 }}>{title}</h1><div style={{ color: "var(--mut)", fontSize: 13 }} >{sub}</div></div>
      </div>
      {action}
    </div>
  );
}
export function RowActions({ onEdit, onDel }) {
  return <div className="row" style={{ gap: 2, justifyContent: "flex-end" }}>
    <button className="btn-ghost" style={{ padding: 7, borderRadius: 8 }} onClick={onEdit}><Pencil size={15} /></button>
    <button className="btn-dng" style={{ padding: 7, borderRadius: 8 }} onClick={() => { if (confirm("Wirklich löschen?")) onDel(); }}><Trash2 size={15} /></button>
  </div>;
}
export function SearchBar({ q, setQ, placeholder }) {
  return <div style={{ position: "relative", marginBottom: 14, maxWidth: 360 }}>
    <Search size={15} style={{ position: "absolute", left: 11, top: 11, color: "var(--dim)" }} />
    <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={placeholder} style={{ paddingLeft: 34 }} />
  </div>;
}

// Kopiert auch über http:// im Heimnetz, wo navigator.clipboard gesperrt ist.
async function copyText(text) {
  if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text);
  const el = document.createElement("textarea");
  el.value = text; el.style.position = "fixed"; el.style.opacity = "0";
  document.body.appendChild(el); el.select();
  const ok = document.execCommand("copy"); el.remove();
  if (!ok) throw new Error("copy");
}
export function CopyText({ text, label }) {
  const [done, setDone] = useState(false);
  if (!text) return <span style={{ color: "var(--dim)" }}>—</span>;
  const copy = async (e) => { e.stopPropagation(); try { await copyText(text); setDone(true); setTimeout(() => setDone(false), 1200); } catch { prompt("Zum Kopieren:", text); } };
  return <button className="copy mono" onClick={copy} title={`${text} kopieren`}>{label || text}{done ? <Check size={12} color="var(--ok)" /> : <Copy size={12} />}</button>;
}
export function ErrorNote({ children }) {
  if (!children) return null;
  return <div role="alert" className="row" style={{ color: "var(--dng)", border: "1px solid var(--dng)", borderRadius: 10, padding: "9px 12px", fontSize: 13, fontWeight: 600 }}><AlertTriangle size={15} style={{ flexShrink: 0 }} />{children}</div>;
}
export function FormButtons({ onClose, onSave, busy, label = "Speichern" }) {
  return <div className="row" style={{ justifyContent: "flex-end" }}><button className="btn btn-ghost" onClick={onClose}>Abbrechen</button><button className="btn btn-acc" onClick={onSave} disabled={busy}><Check size={15} />{busy ? "Bitte warten…" : label}</button></div>;
}
// Speichert über die API, zeigt Fehlermeldungen des Servers und schließt erst bei Erfolg.
export function useSaver(api, type, onDone) {
  const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);
  const save = async (obj) => {
    setErr(""); setBusy(true);
    try {
      const r = await api.upsert(type, obj);
      if (!r.ok) { setErr((await r.json().catch(() => ({}))).error || "Speichern fehlgeschlagen."); return; }
      await api.refresh(); onDone(obj);
    } catch { setErr("Server nicht erreichbar."); } finally { setBusy(false); }
  };
  return { save, err, busy };
}
export const ipSort = (a, b) => (a.ip === b.ip ? 0 : !a.ip ? 1 : !b.ip ? -1 : ipNum(a.ip) - ipNum(b.ip));
const ipNum = (ip) => ip.split(".").reduce((n, p) => n * 256 + Number(p), 0);
export const placeName = (db, roomId) => {
  const room = db.rooms.find((r) => r.id === roomId);
  return room ? `${db.sites.find((s) => s.id === room.siteId)?.name || "?"} · ${room.name}` : "";
};

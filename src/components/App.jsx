"use client";
import React, { useState, useEffect, useMemo, useCallback } from "react";
import { useSession, signIn, signOut } from "next-auth/react";
import {
  LayoutGrid, Boxes, KeyRound, Printer, Cable, MonitorSmartphone,
  Shield, Settings, LogOut, Plus, Search, Trash2, Pencil, X, Eye, EyeOff,
  AlertTriangle, Bell, CircleDollarSign, Cpu, Server, Users, Tag, ScanLine,
  ExternalLink, Box, Layers, Check, ChevronRight,
  Wrench, Boxes as BoxesIcon, ShieldCheck, Network, House, BookOpen, Download,
} from "lucide-react";
import { uid, eur, daysUntil, ICONS, roleLabel, Modal, Field, G2, BrandBadge, Empty, PwField, CredPeek, SectionHead, RowActions, SearchBar, CopyText, ErrorNote, FormButtons, useSaver, ipSort, placeName } from "./ui";
import NetworkView from "./NetworkView";
import PlacesView from "./PlacesView";
import GuidesView from "./GuidesView";
import DeviceView from "./DeviceView";
import SearchView from "./SearchView";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from "recharts";

/* ---------- AUTH ---------- */
function Auth() {
  const [mode, setMode] = useState("login");
  const [u, setU] = useState(""); const [p, setP] = useState(""); const [name, setName] = useState("");
  const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);
  useEffect(() => { fetch("/api/setup").then((r) => r.json()).then((d) => { setMode(d.hasUsers ? "login" : "register"); }).catch(() => {}); }, []);
  const submit = async () => {
    setErr(""); setBusy(true);
    try {
      if (mode === "register") {
        if (!u.trim() || !p) { setErr("Benutzername und Passwort erforderlich."); setBusy(false); return; }
        const res = await fetch("/api/register", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ username: u, password: p, name }) });
        const data = await res.json();
        if (!res.ok) { setErr(data.error || "Registrierung fehlgeschlagen."); setBusy(false); return; }
      }
      const r = await signIn("credentials", { username: u, password: p, redirect: false });
      if (r?.error) setErr("Login fehlgeschlagen.");
    } catch { setErr("Netzwerkfehler."); } finally { setBusy(false); }
  };
  return (
    <div style={{ position: "relative", zIndex: 1, display: "flex", alignItems: "center", justifyContent: "center", padding: 20, minHeight: "100vh" }}>
      <div className="card fade" style={{ width: "100%", maxWidth: 420, padding: 32 }}>
        <div className="row" style={{ gap: 12, marginBottom: 6 }}>
          <div style={{ width: 42, height: 42, borderRadius: 12, background: "var(--acc)", display: "grid", placeItems: "center" }}><Boxes size={24} color="#1a1206" /></div>
          <div><h1 style={{ fontSize: 21 }}>HausLab</h1><div style={{ fontSize: 12, color: "var(--mut)" }}>Inventar &amp; Lizenz-Zentrale</div></div>
        </div>
        <p style={{ color: "var(--mut)", fontSize: 13, margin: "14px 0 22px" }}>{mode === "register" ? "Lege dein Konto an. Du wirst Administrator." : "Willkommen zurück. Bitte anmelden."}</p>
        <div className="grid">
          {mode === "register" && <Field label="Anzeigename (optional)"><input value={name} onChange={(e) => setName(e.target.value)} placeholder="z. B. Christina" /></Field>}
          <Field label="Benutzername"><input value={u} onChange={(e) => setU(e.target.value)} placeholder="benutzer" onKeyDown={(e) => e.key === "Enter" && submit()} /></Field>
          <Field label="Passwort"><PwField value={p} onChange={setP} placeholder="••••••••" /></Field>
          {err && <div className="chip" style={{ color: "var(--dng)", borderColor: "var(--dng)", alignSelf: "start" }}><AlertTriangle size={13} />{err}</div>}
          <button className="btn btn-acc" style={{ justifyContent: "center", marginTop: 4 }} onClick={submit} disabled={busy}>{busy ? "Bitte warten…" : mode === "register" ? "Konto erstellen" : "Anmelden"}</button>
          {mode === "login" && <div style={{ fontSize: 12.5, color: "var(--mut)", textAlign: "center" }}>Neue Konten legt der Administrator an.</div>}
        </div>
      </div>
    </div>
  );
}

/* ---------- DASHBOARD ---------- */
function Dashboard({ db, me, go }) {
  const totalValue = db.devices.reduce((s, d) => s + (Number(d.price) || 0), 0);
  const counts = useMemo(() => { const m = {}; db.categories.forEach((c) => (m[c.id] = 0)); db.devices.forEach((d) => { if (m[d.categoryId] != null) m[d.categoryId]++; }); return m; }, [db]);
  const warranties = db.devices.map((d) => ({ d, days: daysUntil(d.warrantyUntil) })).filter((x) => x.days != null && x.days <= 60).sort((a, b) => a.days - b.days);
  const renewals = db.licenses.filter((l) => l.type === "abo" && l.reminder && l.renewalDate).map((l) => ({ l, days: daysUntil(l.renewalDate) })).filter((x) => x.days != null && x.days <= 45).sort((a, b) => a.days - b.days);
  const chartData = db.categories.map((c) => ({ name: c.name.length > 12 ? c.name.slice(0, 11) + "…" : c.name, value: db.devices.filter((d) => d.categoryId === c.id).reduce((s, d) => s + (Number(d.price) || 0), 0), color: c.color })).filter((x) => x.value > 0);
  const stat = (icon, label, val, sub) => (
    <div className="card" style={{ padding: 18, flex: 1, minWidth: 170 }}>
      <div className="row" style={{ color: "var(--mut)", fontSize: 12, fontWeight: 700 }}>{icon}{label}</div>
      <div style={{ fontFamily: "var(--disp)", fontSize: 26, fontWeight: 800, marginTop: 6 }}>{val}</div>
      {sub && <div style={{ fontSize: 12, color: "var(--mut)", marginTop: 2 }}>{sub}</div>}
    </div>
  );
  return (
    <div className="fade">
      <SectionHead title="Dashboard" sub={`Hallo ${me.name} · ${roleLabel(me.role)}`} />
      <div className="row" style={{ flexWrap: "wrap", gap: 14, marginBottom: 18 }}>
        {stat(<Network size={15} color="var(--acc2)" />, "IP-Adressen", db.addresses.filter((a) => a.ip).length, `in ${db.networks.length} ${db.networks.length === 1 ? "Netz" : "Netzen"}`)}
        {stat(<CircleDollarSign size={15} color="var(--acc)" />, "Gesamtwert Inventar", eur(totalValue), `${db.devices.length} Geräte erfasst`)}
        {stat(<KeyRound size={15} color="var(--acc2)" />, "Lizenzen & Abos", db.licenses.length, `${db.licenses.filter((l) => l.type === "abo").length} Abos`)}
        {stat(<Layers size={15} color="#4ade80" />, "Filament-Rollen", db.filament.length, `${db.nozzles.length} Düsen im Lager`)}
        {stat(<Cable size={15} color="#f472b6" />, "Kabel verwaltet", db.lanCables.length + db.videoCables.length, `${db.lanCables.length} LAN · ${db.videoCables.length} Video`)}
      </div>
      {(warranties.length > 0 || renewals.length > 0) && (
        <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fit,minmax(280px,1fr))", marginBottom: 18 }}>
          <div className="card" style={{ padding: 16 }}>
            <div className="row" style={{ color: "var(--warn)", fontWeight: 800, marginBottom: 10 }}><AlertTriangle size={16} />Garantie läuft bald ab</div>
            {warranties.length === 0 ? <div style={{ color: "var(--mut)", fontSize: 13 }}>Keine Garantien in den nächsten 60 Tagen.</div> : warranties.slice(0, 5).map(({ d, days }) => (
              <div key={d.id} className="row" style={{ justifyContent: "space-between", padding: "6px 0", borderBottom: "1px solid var(--bd)" }}><span style={{ fontWeight: 600 }}>{d.name}</span><span className="chip" style={{ color: days < 14 ? "var(--dng)" : "var(--warn)", borderColor: "currentColor" }}>{days < 0 ? "abgelaufen" : `in ${days} T.`}</span></div>))}
          </div>
          <div className="card" style={{ padding: 16 }}>
            <div className="row" style={{ color: "var(--acc2)", fontWeight: 800, marginBottom: 10 }}><Bell size={16} />Kündigungs-Reminder</div>
            {renewals.length === 0 ? <div style={{ color: "var(--mut)", fontSize: 13 }}>Keine Abos in den nächsten 45 Tagen.</div> : renewals.slice(0, 5).map(({ l, days }) => (
              <div key={l.id} className="row" style={{ justifyContent: "space-between", padding: "6px 0", borderBottom: "1px solid var(--bd)" }}><span style={{ fontWeight: 600 }}>{l.name}</span><span className="chip" style={{ color: days < 14 ? "var(--dng)" : "var(--acc2)", borderColor: "currentColor" }}>Verlängert in {days} T.</span></div>))}
          </div>
        </div>
      )}
      <h3 style={{ fontSize: 15, color: "var(--mut)", textTransform: "uppercase", letterSpacing: ".06em", marginBottom: 12 }}>Kategorien</h3>
      <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fill,minmax(180px,1fr))", marginBottom: 22 }}>
        {db.categories.map((c, i) => { const Ico = ICONS[c.icon] || Box; return (
          <button key={c.id} className="card tile" style={{ padding: 18, textAlign: "left", animationDelay: `${i * 30}ms` }} onClick={() => go({ view: "category", catId: c.id })}>
            <div className="row" style={{ justifyContent: "space-between" }}>
              <div style={{ width: 44, height: 44, borderRadius: 12, display: "grid", placeItems: "center", background: c.color + "22", border: `1px solid ${c.color}55` }}><Ico size={22} color={c.color} /></div>
              <span style={{ fontFamily: "var(--disp)", fontSize: 30, fontWeight: 800, color: c.color }}>{counts[c.id] ?? 0}</span>
            </div>
            <div style={{ fontWeight: 700, marginTop: 12 }}>{c.name}</div>
            <div className="row" style={{ color: "var(--dim)", fontSize: 12, marginTop: 2 }}>öffnen <ChevronRight size={13} /></div>
          </button>); })}
        <SpecialTile color="#a78bfa" Ico={KeyRound} n={db.licenses.length} label="Software & Lizenzen" onClick={() => go({ view: "licenses" })} />
        <SpecialTile color="#22d3ee" Ico={Cable} n={db.lanCables.length} label="LAN-Kabel" onClick={() => go({ view: "lan" })} />
        <SpecialTile color="#f472b6" Ico={MonitorSmartphone} n={db.videoCables.length} label="HDMI / DisplayPort" onClick={() => go({ view: "video" })} />
        <SpecialTile color="#4ade80" Ico={BoxesIcon} n={db.filament.length + db.nozzles.length} label="3D-Druck Studio" onClick={() => go({ view: "studio" })} />
      </div>
      {chartData.length > 0 && (
        <div className="card" style={{ padding: 18 }}>
          <div className="row" style={{ color: "var(--mut)", fontWeight: 700, marginBottom: 10 }}><CircleDollarSign size={15} color="var(--acc)" />Investitionen pro Kategorie</div>
          <div style={{ height: 220 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 6, right: 6, left: -10, bottom: 0 }}>
                <XAxis dataKey="name" tick={{ fill: "#8395a8", fontSize: 11 }} axisLine={{ stroke: "#26323f" }} tickLine={false} />
                <YAxis tick={{ fill: "#8395a8", fontSize: 11 }} axisLine={false} tickLine={false} tickFormatter={(v) => v + "€"} />
                <Tooltip cursor={{ fill: "rgba(255,255,255,.04)" }} contentStyle={{ background: "#10161f", border: "1px solid #324252", borderRadius: 10, color: "#e7edf4" }} formatter={(v) => eur(v)} />
                <Bar dataKey="value" radius={[6, 6, 0, 0]}>{chartData.map((e, i) => <Cell key={i} fill={e.color} />)}</Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}
    </div>
  );
}
const SpecialTile = ({ color, Ico, n, label, onClick }) => (
  <button className="card tile" style={{ padding: 18, textAlign: "left", borderStyle: "dashed" }} onClick={onClick}>
    <div className="row" style={{ justifyContent: "space-between" }}>
      <div style={{ width: 44, height: 44, borderRadius: 12, display: "grid", placeItems: "center", background: color + "22", border: `1px solid ${color}55` }}><Ico size={22} color={color} /></div>
      <span style={{ fontFamily: "var(--disp)", fontSize: 30, fontWeight: 800, color }}>{n}</span>
    </div>
    <div style={{ fontWeight: 700, marginTop: 12 }}>{label}</div>
    <div className="row" style={{ color: "var(--dim)", fontSize: 12, marginTop: 2 }}>verwalten <ChevronRight size={13} /></div>
  </button>
);

/* ---------- GERÄTE ---------- */
const noNulls = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v ?? ""]));
export function DeviceForm({ db, api, cat: startCat, initial, owners, onDone, onClose }) {
  const blank = { id: uid(), categoryId: startCat.id, name: "", brand: "", serial: "", purchaseDate: "", price: "", owner: "", warrantyUntil: "", retailer: "", ip: "", image: "", notes: "", roomId: "", hostId: "", uplinkId: "", uplinkPort: "", specs: {}, fields: {} };
  const [f, setF] = useState(initial ? { ...blank, ...noNulls(initial), specs: { ...initial.specs }, fields: { ...initial.fields } } : blank);
  const set = (k, v) => setF((p) => ({ ...p, [k]: v }));
  const cat = db.categories.find((c) => c.id === f.categoryId) || startCat;
  const { save, err, busy } = useSaver(api, "devices", onDone);
  const others = db.devices.filter((d) => d.id !== f.id).sort((a, b) => a.name.localeCompare(b.name, "de"));
  const setSpec = (k, v) => setF((p) => ({ ...p, specs: { ...p.specs, [k]: v } }));
  const setCustom = (k, v) => setF((p) => ({ ...p, fields: { ...p.fields, [k]: v } }));
  return (
    <Modal title={(initial ? "Gerät bearbeiten" : "Gerät hinzufügen")} onClose={onClose} wide>
      <div className="grid">
        <G2><Field label="Bezeichnung *"><input autoFocus value={f.name} onChange={(e) => set("name", e.target.value)} placeholder="z. B. Wohnzimmer-PC" /></Field><Field label="Kategorie"><select value={f.categoryId} onChange={(e) => set("categoryId", e.target.value)}>{db.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field></G2>
        <div className="card" style={{ padding: 14, background: "var(--bg3)" }}>
          <div className="row" style={{ color: "var(--acc2)", fontWeight: 800, marginBottom: 10 }}><Network size={15} />Standort &amp; Verknüpfungen</div>
          <G2>
            <Field label="Wohnung & Raum"><select value={f.roomId} onChange={(e) => set("roomId", e.target.value)}><option value="">— kein Raum —</option>{db.sites.map((s) => <optgroup key={s.id} label={s.name}>{db.rooms.filter((r) => r.siteId === s.id).map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</optgroup>)}</select></Field>
            <Field label="Läuft auf (bei VMs & Containern)"><select value={f.hostId} onChange={(e) => set("hostId", e.target.value)}><option value="">—</option>{others.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select></Field>
            <Field label="Angeschlossen an"><select value={f.uplinkId} onChange={(e) => set("uplinkId", e.target.value)}><option value="">—</option>{others.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select></Field>
            <Field label="Port / Verbindung"><input value={f.uplinkPort} onChange={(e) => set("uplinkPort", e.target.value)} placeholder="z. B. Port 8 oder WLAN" /></Field>
          </G2>
        </div>
        <G2><Field label="Hersteller"><select value={f.brand} onChange={(e) => set("brand", e.target.value)}><option value="">— wählen —</option>{db.brands.map((b) => <option key={b.n} value={b.n}>{b.n}</option>)}</select></Field><Field label="Seriennummer"><input className="mono" value={f.serial} onChange={(e) => set("serial", e.target.value)} /></Field></G2>
        <G2><Field label="Kaufdatum"><input type="date" value={f.purchaseDate} onChange={(e) => set("purchaseDate", e.target.value)} /></Field><Field label="Kaufpreis (€)"><input type="number" step="0.01" value={f.price} onChange={(e) => set("price", e.target.value)} placeholder="0.00" /></Field></G2>
        <G2><Field label="Besitzer"><select value={f.owner} onChange={(e) => set("owner", e.target.value)}><option value="">— wählen —</option>{owners.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}</select></Field><Field label="Garantie bis"><input type="date" value={f.warrantyUntil} onChange={(e) => set("warrantyUntil", e.target.value)} /></Field></G2>
        <G2><Field label="Händler"><input value={f.retailer} onChange={(e) => set("retailer", e.target.value)} placeholder="z. B. Amazon, Mindfactory" /></Field><Field label="Weboberfläche (Link)"><input className="mono" value={f.ip} onChange={(e) => set("ip", e.target.value)} placeholder="https://192.168.178.10:8006" /></Field></G2>
        <Field label="Bild-URL (optional)"><input value={f.image} onChange={(e) => set("image", e.target.value)} placeholder="https://…" /></Field>
        {cat.pc && (
          <div className="card" style={{ padding: 14, background: "var(--bg3)" }}>
            <div className="row" style={{ color: "var(--acc)", fontWeight: 800, marginBottom: 10 }}><Cpu size={15} />PC-Spezifikationen</div>
            <G2><Field label="CPU"><input value={f.specs.cpu || ""} onChange={(e) => setSpec("cpu", e.target.value)} /></Field><Field label="RAM"><input value={f.specs.ram || ""} onChange={(e) => setSpec("ram", e.target.value)} placeholder="z. B. 32 GB DDR5" /></Field></G2>
            <div style={{ height: 12 }} />
            <G2><Field label="GPU"><input value={f.specs.gpu || ""} onChange={(e) => setSpec("gpu", e.target.value)} /></Field><Field label="Mainboard / Kühlung"><input value={f.specs.board || ""} onChange={(e) => setSpec("board", e.target.value)} /></Field></G2>
            <div style={{ height: 12 }} />
            <Field label="Betriebssystem"><input value={f.specs.os || ""} onChange={(e) => setSpec("os", e.target.value)} placeholder="z. B. Windows 11 Pro" /></Field>
          </div>
        )}
        {(cat.custom || []).length > 0 && (
          <div className="card" style={{ padding: 14, background: "var(--bg3)" }}>
            <div className="row" style={{ color: "var(--acc2)", fontWeight: 800, marginBottom: 10 }}><Tag size={15} />Zusatzfelder</div>
            <div className="grid">{cat.custom.map((cf) => (<Field key={cf} label={cf}><input value={f.fields[cf] || ""} onChange={(e) => setCustom(cf, e.target.value)} /></Field>))}</div>
          </div>
        )}
        <Field label="Notizen"><textarea rows={3} value={f.notes} onChange={(e) => set("notes", e.target.value)} /></Field>
        <ErrorNote>{err}</ErrorNote>
        <FormButtons onClose={onClose} onSave={() => save(f)} busy={busy} />
      </div>
    </Modal>
  );
}
function CategoryView({ db, api, cat, canEdit, owners, go }) {
  const [q, setQ] = useState(""); const [edit, setEdit] = useState(null); const [open, setOpen] = useState(false);
  const list = db.devices.filter((d) => d.categoryId === cat.id).filter((d) => !q || [d.name, d.brand, d.serial, d.retailer, placeName(db, d.roomId), ...db.addresses.filter((a) => a.deviceId === d.id).flatMap((a) => [a.ip, a.mac])].join(" ").toLowerCase().includes(q.toLowerCase()));
  const ownerName = (id) => owners.find((o) => o.id === id)?.name || "—";
  const del = async (id) => { await api.remove("devices", id); await api.refresh(); };
  const addr = (d) => db.addresses.filter((a) => a.deviceId === d.id && a.ip).sort(ipSort);
  const Ico = ICONS[cat.icon] || Box;
  return (
    <div className="fade">
      <SectionHead title={cat.name} sub={`${list.length} Einträge`} icon={<Ico size={22} color={cat.color} />} action={canEdit && <button className="btn btn-acc" onClick={() => { setEdit(null); setOpen(true); }}><Plus size={15} />Gerät hinzufügen</button>} />
      <SearchBar q={q} setQ={setQ} placeholder="Geräte durchsuchen…" />
      <div className="card scroll" style={{ overflow: "auto" }}>
        {list.length === 0 ? <Empty icon={Ico} text="Noch keine Geräte" hint={canEdit ? "Lege oben dein erstes Gerät an." : "Nur-Lese-Zugriff."} /> : (
          <table>
            <thead><tr><th>Gerät</th><th>IP-Adresse</th><th>Standort</th><th>Hersteller</th><th>Besitzer</th><th>Garantie</th>{canEdit && <th></th>}</tr></thead>
            <tbody>{list.map((d) => { const wd = daysUntil(d.warrantyUntil); return (
              <tr key={d.id}>
                <td><button className="link" onClick={() => go({ view: "device", id: d.id })}>{d.name}</button>{cat.pc && d.specs?.cpu && <div className="mono" style={{ fontSize: 11, color: "var(--mut)" }}>{[d.specs.cpu, d.specs.gpu].filter(Boolean).join(" · ")}</div>}{d.serial && <div className="mono" style={{ fontSize: 11, color: "var(--dim)" }}>SN {d.serial}</div>}</td>
                <td>{addr(d).length ? addr(d).map((a) => <div key={a.id}><CopyText text={a.ip} /></div>) : <span style={{ color: "var(--dim)" }}>—</span>}</td>
                <td>{placeName(db, d.roomId) || <span style={{ color: "var(--dim)" }}>—</span>}</td>
                <td><BrandBadge brand={d.brand} brands={db.brands} /></td>
                <td>{ownerName(d.owner)}</td>
                <td>{d.warrantyUntil ? <span className="chip" style={{ color: wd < 0 ? "var(--dim)" : wd < 60 ? "var(--warn)" : "var(--ok)", borderColor: "currentColor" }}>{wd < 0 ? "abgelaufen" : `${wd} T.`}</span> : <span style={{ color: "var(--dim)" }}>—</span>}</td>
                {canEdit && <td><RowActions onEdit={() => { setEdit(d); setOpen(true); }} onDel={() => del(d.id)} /></td>}
              </tr>); })}</tbody>
          </table>
        )}
      </div>
      {open && <DeviceForm db={db} api={api} cat={cat} initial={edit} owners={owners} onDone={() => { setOpen(false); setEdit(null); }} onClose={() => { setOpen(false); setEdit(null); }} />}
    </div>
  );
}

/* ---------- LIZENZEN ---------- */
function LicenseView({ db, api, canEdit, owners }) {
  const [open, setOpen] = useState(false); const [edit, setEdit] = useState(null); const [q, setQ] = useState("");
  const list = db.licenses.filter((l) => !q || (l.name || "").toLowerCase().includes(q.toLowerCase()));
  const ownerName = (id) => owners.find((o) => o.id === id)?.name || "—";
  const save = async (l) => { await api.upsert("licenses", l); await api.refresh(); setOpen(false); setEdit(null); };
  const del = async (id) => { await api.remove("licenses", id); await api.refresh(); };
  const monthly = list.filter((l) => l.type === "abo").reduce((s, l) => s + (l.interval === "yearly" ? (Number(l.cost) || 0) / 12 : (Number(l.cost) || 0)), 0);
  return (
    <div className="fade">
      <SectionHead title="Software & Lizenzen" sub={`${list.length} Einträge · ~${eur(monthly)}/Monat an Abos`} icon={<KeyRound size={22} color="#a78bfa" />} action={canEdit && <button className="btn btn-acc" onClick={() => { setEdit(null); setOpen(true); }}><Plus size={15} />Lizenz hinzufügen</button>} />
      <SearchBar q={q} setQ={setQ} placeholder="Software suchen…" />
      <div className="card scroll" style={{ overflow: "auto" }}>
        {list.length === 0 ? <Empty icon={KeyRound} text="Keine Lizenzen erfasst" /> : (
          <table>
            <thead><tr><th>Software</th><th>Besitzer</th><th>Typ</th><th>Kosten</th><th>Verlängerung</th><th>Zugang</th>{canEdit && <th></th>}</tr></thead>
            <tbody>{list.map((l) => { const rd = daysUntil(l.renewalDate); return (
              <tr key={l.id}>
                <td><div style={{ fontWeight: 700 }}>{l.name}</div>{l.key && <div className="mono" style={{ fontSize: 11, color: "var(--dim)" }}>{l.key}</div>}</td>
                <td>{ownerName(l.owner)}</td>
                <td><span className="chip" style={{ color: l.type === "abo" ? "var(--acc2)" : "var(--ok)", borderColor: "currentColor" }}>{l.type === "abo" ? "Abo" : "Lifetime"}</span></td>
                <td className="mono">{l.cost ? eur(l.cost) + (l.type === "abo" ? (l.interval === "yearly" ? "/J" : "/M") : "") : "—"}</td>
                <td>{l.type === "abo" && l.renewalDate ? <span className="chip" style={{ color: rd != null && rd < 14 ? "var(--dng)" : "var(--mut)", borderColor: "currentColor" }}>{l.reminder ? <Bell size={11} /> : null}{rd != null ? `${rd} T.` : l.renewalDate}</span> : <span style={{ color: "var(--dim)" }}>—</span>}</td>
                <td>{l.locked && l.loginUser ? <span className="chip">{l.loginUser}</span> : l.loginUser ? <CredPeek user={l.loginUser} pass={l.loginPass} /> : <span style={{ color: "var(--dim)" }}>—</span>}</td>
                {canEdit && <td><RowActions onEdit={() => { setEdit(l); setOpen(true); }} onDel={() => del(l.id)} /></td>}
              </tr>); })}</tbody>
          </table>
        )}
      </div>
      {open && <LicenseForm initial={edit} owners={owners} onSave={save} onClose={() => { setOpen(false); setEdit(null); }} />}
    </div>
  );
}
function LicenseForm({ initial, owners, onSave, onClose }) {
  const blank = { id: uid(), name: "", key: "", owner: "", loginUser: "", loginPass: "", type: "abo", cost: "", interval: "monthly", renewalDate: "", cancelPeriod: "", reminder: true, notes: "" };
  const [f, setF] = useState(initial ? { ...blank, ...noNulls(initial) } : blank);
  const set = (k, v) => setF((p) => ({ ...p, [k]: v }));
  return (
    <Modal title={initial ? "Lizenz bearbeiten" : "Lizenz hinzufügen"} onClose={onClose} wide>
      <div className="grid">
        <G2><Field label="Software-Name *"><input value={f.name} onChange={(e) => set("name", e.target.value)} placeholder="z. B. Microsoft 365" /></Field><Field label="Lizenzschlüssel"><input className="mono" disabled={f.locked} value={f.key} onChange={(e) => set("key", e.target.value)} placeholder="XXXX-XXXX-…" /></Field></G2>
        <G2><Field label="Besitzer"><select value={f.owner} onChange={(e) => set("owner", e.target.value)}><option value="">— wählen —</option>{owners.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}</select></Field><Field label="Typ"><select value={f.type} onChange={(e) => set("type", e.target.value)}><option value="abo">Abo</option><option value="lifetime">Lebenslange Kauflizenz</option></select></Field></G2>
        <div className="card" style={{ padding: 14, background: "var(--bg3)" }}>
          <div className="row" style={{ color: "var(--mut)", fontWeight: 700, marginBottom: 10, fontSize: 12 }}><Shield size={14} />Anmeldedaten (optional)</div>
          <G2><Field label="Benutzer / E-Mail"><input value={f.loginUser} onChange={(e) => set("loginUser", e.target.value)} /></Field><Field label={f.locked ? "Passwort (nur für Besitzer & Admin)" : "Passwort"}><PwField value={f.loginPass} onChange={(v) => set("loginPass", v)} /></Field></G2>
        </div>
        <G2><Field label={f.type === "abo" ? "Kosten" : "Einmalpreis (€)"}><input type="number" step="0.01" value={f.cost} onChange={(e) => set("cost", e.target.value)} /></Field>{f.type === "abo" ? <Field label="Intervall"><select value={f.interval} onChange={(e) => set("interval", e.target.value)}><option value="monthly">monatlich</option><option value="yearly">jährlich</option></select></Field> : <div />}</G2>
        {f.type === "abo" && (<>
          <G2><Field label="Nächste Verlängerung"><input type="date" value={f.renewalDate} onChange={(e) => set("renewalDate", e.target.value)} /></Field><Field label="Kündigungsfrist"><input value={f.cancelPeriod} onChange={(e) => set("cancelPeriod", e.target.value)} placeholder="z. B. 1 Monat" /></Field></G2>
          <label className="row" style={{ cursor: "pointer", gap: 8 }}><input type="checkbox" style={{ width: "auto" }} checked={f.reminder} onChange={(e) => set("reminder", e.target.checked)} /><span style={{ textTransform: "none", letterSpacing: 0, color: "var(--tx)", fontWeight: 600 }}>Kündigungs-Reminder im Dashboard anzeigen</span></label>
        </>)}
        <Field label="Notizen"><textarea rows={2} value={f.notes} onChange={(e) => set("notes", e.target.value)} /></Field>
        <div className="row" style={{ justifyContent: "flex-end", gap: 10 }}><button className="btn btn-ghost" onClick={onClose}>Abbrechen</button><button className="btn btn-acc" onClick={() => f.name.trim() && onSave(f)}><Check size={15} />Speichern</button></div>
      </div>
    </Modal>
  );
}

/* ---------- KABEL ---------- */
function CableView({ db, api, kind, canEdit }) {
  const isLan = kind === "lan"; const key = isLan ? "lanCables" : "videoCables";
  const [open, setOpen] = useState(false); const [edit, setEdit] = useState(null);
  const list = db[key];
  const save = async (c) => { await api.upsert(key, c); await api.refresh(); setOpen(false); setEdit(null); };
  const del = async (id) => { await api.remove(key, id); await api.refresh(); };
  const types = isLan ? ["Cat.5e", "Cat.6", "Cat.6a", "Cat.7", "Cat.8", "Glasfaser"] : ["HDMI 2.0", "HDMI 2.1", "DisplayPort 1.4", "DisplayPort 2.1", "USB-C / DP-Alt", "Mini-DP"];
  return (
    <div className="fade">
      <SectionHead title={isLan ? "LAN-Kabel" : "HDMI / DisplayPort"} sub={`${list.length} Kabel`} icon={isLan ? <Cable size={22} color="#22d3ee" /> : <MonitorSmartphone size={22} color="#f472b6" />} action={canEdit && <button className="btn btn-acc" onClick={() => { setEdit(null); setOpen(true); }}><Plus size={15} />Kabel hinzufügen</button>} />
      <div className="card scroll" style={{ overflow: "auto" }}>
        {list.length === 0 ? <Empty icon={Cable} text="Keine Kabel erfasst" hint="Behalte den Überblick, welches Kabel wo steckt." /> : (
          <table>
            <thead><tr><th>Typ</th><th>Länge</th><th>Farbe</th>{!isLan && <th>Besonderheit</th>}<th>Status / Verbindung</th>{canEdit && <th></th>}</tr></thead>
            <tbody>{list.map((c) => (
              <tr key={c.id}>
                <td><span className="chip">{c.type}</span></td>
                <td className="mono">{c.length || "—"}</td>
                <td><div className="row" style={{ gap: 7 }}><span style={{ width: 13, height: 13, borderRadius: 4, background: c.colorHex || "#888", border: "1px solid var(--bd2)" }} />{c.color || "—"}</div></td>
                {!isLan && <td>{c.feature || "—"}</td>}
                <td>{c.status === "active" ? <span style={{ fontSize: 13 }}><span className="chip" style={{ color: "var(--ok)", borderColor: "var(--ok)", marginRight: 6 }}>aktiv</span>{c.from} → {c.to}</span> : <span className="chip" style={{ color: "var(--mut)" }}>im Lager</span>}</td>
                {canEdit && <td><RowActions onEdit={() => { setEdit(c); setOpen(true); }} onDel={() => del(c.id)} /></td>}
              </tr>))}</tbody>
          </table>
        )}
      </div>
      {open && <CableForm isLan={isLan} types={types} initial={edit} onSave={save} onClose={() => { setOpen(false); setEdit(null); }} />}
    </div>
  );
}
function CableForm({ isLan, types, initial, onSave, onClose }) {
  const blank = { id: uid(), type: types[0], length: "", color: "", colorHex: "#3b82f6", feature: "", status: "stock", from: "", to: "" };
  const [f, setF] = useState(initial || blank); const set = (k, v) => setF((p) => ({ ...p, [k]: v }));
  return (
    <Modal title={initial ? "Kabel bearbeiten" : "Kabel hinzufügen"} onClose={onClose}>
      <div className="grid">
        <G2><Field label="Typ"><select value={f.type} onChange={(e) => set("type", e.target.value)}>{types.map((t) => <option key={t}>{t}</option>)}</select></Field><Field label="Länge"><input value={f.length} onChange={(e) => set("length", e.target.value)} placeholder="z. B. 2 m" /></Field></G2>
        <G2><Field label="Farbe (Name)"><input value={f.color} onChange={(e) => set("color", e.target.value)} placeholder="z. B. Blau" /></Field><Field label="Farbe"><input type="color" value={f.colorHex} onChange={(e) => set("colorHex", e.target.value)} style={{ height: 38, padding: 4 }} /></Field></G2>
        {!isLan && <Field label="Besonderheit"><input value={f.feature} onChange={(e) => set("feature", e.target.value)} placeholder="geflochten, Winkelstecker, optisch…" /></Field>}
        <Field label="Status"><select value={f.status} onChange={(e) => set("status", e.target.value)}><option value="stock">Im Lager / unbenutzt</option><option value="active">Aktiv / verbaut</option></select></Field>
        {f.status === "active" && (<G2><Field label="Von"><input value={f.from} onChange={(e) => set("from", e.target.value)} placeholder={isLan ? "Switch Port 4" : "PC GPU"} /></Field><Field label="Nach"><input value={f.to} onChange={(e) => set("to", e.target.value)} placeholder={isLan ? "Proxmox-Server" : "Monitor 1"} /></Field></G2>)}
        <div className="row" style={{ justifyContent: "flex-end", gap: 10 }}><button className="btn btn-ghost" onClick={onClose}>Abbrechen</button><button className="btn btn-acc" onClick={() => onSave(f)}><Check size={15} />Speichern</button></div>
      </div>
    </Modal>
  );
}

/* ---------- 3D-STUDIO ---------- */
function Studio({ db, api, canEdit }) {
  const [tab, setTab] = useState("filament"); const [open, setOpen] = useState(false); const [edit, setEdit] = useState(null);
  const saveF = async (x) => { await api.upsert("filament", x); await api.refresh(); setOpen(false); setEdit(null); };
  const saveN = async (x) => { await api.upsert("nozzles", x); await api.refresh(); setOpen(false); setEdit(null); };
  const delF = async (id) => { await api.remove("filament", id); await api.refresh(); };
  const delN = async (id) => { await api.remove("nozzles", id); await api.refresh(); };
  return (
    <div className="fade">
      <SectionHead title="3D-Druck Studio" sub="Filament-Lager &amp; Düsen-Organizer" icon={<BoxesIcon size={22} color="#4ade80" />} action={canEdit && <button className="btn btn-acc" onClick={() => { setEdit(null); setOpen(true); }}><Plus size={15} />{tab === "filament" ? "Filament" : "Düse"} hinzufügen</button>} />
      <div className="row" style={{ gap: 8, marginBottom: 14 }}>
        <button className={"btn" + (tab === "filament" ? " btn-acc" : "")} onClick={() => setTab("filament")}><Layers size={15} />Filament ({db.filament.length})</button>
        <button className={"btn" + (tab === "nozzles" ? " btn-acc" : "")} onClick={() => setTab("nozzles")}><Wrench size={15} />Düsen ({db.nozzles.length})</button>
      </div>
      <div className="card scroll" style={{ overflow: "auto" }}>
        {tab === "filament" ? (
          db.filament.length === 0 ? <Empty icon={Layers} text="Kein Filament im Lager" /> : (
            <table>
              <thead><tr><th>Hersteller</th><th>Typ</th><th>Farbe</th><th>Restmenge</th><th>Händler</th><th>Preis</th>{canEdit && <th></th>}</tr></thead>
              <tbody>{db.filament.map((x) => { const pct = x.total ? Math.max(0, Math.min(100, Math.round((Number(x.remaining) / Number(x.total)) * 100))) : 0; return (
                <tr key={x.id}>
                  <td><BrandBadge brand={x.brand} brands={db.brands} /></td>
                  <td><span className="chip">{x.type}</span></td>
                  <td><div className="row" style={{ gap: 7 }}><span style={{ width: 14, height: 14, borderRadius: 4, background: x.colorHex || "#888", border: "1px solid var(--bd2)" }} />{x.color}</div></td>
                  <td style={{ minWidth: 130 }}><div className="mono" style={{ fontSize: 11, marginBottom: 3 }}>{x.remaining || 0}g / {x.total || 0}g</div><div style={{ height: 6, background: "var(--bg3)", borderRadius: 6, overflow: "hidden" }}><div style={{ width: pct + "%", height: "100%", background: pct < 20 ? "var(--dng)" : "var(--ok)" }} /></div></td>
                  <td>{x.retailer || "—"}</td>
                  <td className="mono">{x.price ? eur(x.price) : "—"}</td>
                  {canEdit && <td><RowActions onEdit={() => { setEdit(x); setOpen(true); }} onDel={() => delF(x.id)} /></td>}
                </tr>); })}</tbody>
            </table>
          )
        ) : (
          db.nozzles.length === 0 ? <Empty icon={Wrench} text="Keine Düsen erfasst" /> : (
            <table>
              <thead><tr><th>Material</th><th>Durchmesser</th><th>Zustand</th><th>Kompatibel mit</th>{canEdit && <th></th>}</tr></thead>
              <tbody>{db.nozzles.map((x) => (
                <tr key={x.id}>
                  <td style={{ fontWeight: 700 }}>{x.material}</td>
                  <td className="mono">{x.diameter}</td>
                  <td><span className="chip" style={{ color: x.condition === "Neu" ? "var(--ok)" : x.condition === "Eingebaut" ? "var(--acc2)" : "var(--mut)", borderColor: "currentColor" }}>{x.condition}</span></td>
                  <td>{x.compat || "—"}</td>
                  {canEdit && <td><RowActions onEdit={() => { setEdit(x); setOpen(true); }} onDel={() => delN(x.id)} /></td>}
                </tr>))}</tbody>
            </table>
          )
        )}
      </div>
      {open && tab === "filament" && <FilamentForm db={db} initial={edit} onSave={saveF} onClose={() => { setOpen(false); setEdit(null); }} />}
      {open && tab === "nozzles" && <NozzleForm initial={edit} onSave={saveN} onClose={() => { setOpen(false); setEdit(null); }} />}
    </div>
  );
}
function FilamentForm({ db, initial, onSave, onClose }) {
  const blank = { id: uid(), brand: "", type: "PLA", color: "", colorHex: "#22c55e", remaining: "", total: "1000", retailer: "", price: "", date: "" };
  const [f, setF] = useState(initial || blank); const set = (k, v) => setF((p) => ({ ...p, [k]: v }));
  return (
    <Modal title={initial ? "Filament bearbeiten" : "Filament hinzufügen"} onClose={onClose} wide>
      <div className="grid">
        <G2><Field label="Hersteller"><select value={f.brand} onChange={(e) => set("brand", e.target.value)}><option value="">— wählen —</option>{db.brands.map((b) => <option key={b.n}>{b.n}</option>)}</select></Field><Field label="Typ"><select value={f.type} onChange={(e) => set("type", e.target.value)}>{["PLA", "PETG", "TPU", "ABS", "ASA", "Nylon", "PC"].map((t) => <option key={t}>{t}</option>)}</select></Field></G2>
        <G2><Field label="Farbe (Name)"><input value={f.color} onChange={(e) => set("color", e.target.value)} placeholder="z. B. Galaxy Black" /></Field><Field label="Farbe"><input type="color" value={f.colorHex} onChange={(e) => set("colorHex", e.target.value)} style={{ height: 38, padding: 4 }} /></Field></G2>
        <G2><Field label="Restgewicht (g)"><input type="number" value={f.remaining} onChange={(e) => set("remaining", e.target.value)} /></Field><Field label="Gesamtgewicht (g)"><input type="number" value={f.total} onChange={(e) => set("total", e.target.value)} /></Field></G2>
        <G2><Field label="Händler"><input value={f.retailer} onChange={(e) => set("retailer", e.target.value)} /></Field><Field label="Kaufpreis (€)"><input type="number" step="0.01" value={f.price} onChange={(e) => set("price", e.target.value)} /></Field></G2>
        <Field label="Kaufdatum"><input type="date" value={f.date} onChange={(e) => set("date", e.target.value)} /></Field>
        <div className="row" style={{ justifyContent: "flex-end", gap: 10 }}><button className="btn btn-ghost" onClick={onClose}>Abbrechen</button><button className="btn btn-acc" onClick={() => onSave(f)}><Check size={15} />Speichern</button></div>
      </div>
    </Modal>
  );
}
function NozzleForm({ initial, onSave, onClose }) {
  const blank = { id: uid(), material: "Messing", diameter: "0,4 mm", condition: "Neu", compat: "" };
  const [f, setF] = useState(initial || blank); const set = (k, v) => setF((p) => ({ ...p, [k]: v }));
  return (
    <Modal title={initial ? "Düse bearbeiten" : "Düse hinzufügen"} onClose={onClose}>
      <div className="grid">
        <G2><Field label="Material"><select value={f.material} onChange={(e) => set("material", e.target.value)}>{["Messing", "Gehärteter Stahl", "Edelstahl", "Gehärteter Stahl + Beschichtung", "Rubin"].map((m) => <option key={m}>{m}</option>)}</select></Field><Field label="Durchmesser"><select value={f.diameter} onChange={(e) => set("diameter", e.target.value)}>{["0,2 mm", "0,3 mm", "0,4 mm", "0,5 mm", "0,6 mm", "0,8 mm", "1,0 mm"].map((d) => <option key={d}>{d}</option>)}</select></Field></G2>
        <Field label="Zustand"><select value={f.condition} onChange={(e) => set("condition", e.target.value)}>{["Neu", "Eingebaut", "Gebraucht"].map((c) => <option key={c}>{c}</option>)}</select></Field>
        <Field label="Kompatibel mit (Drucker)"><input value={f.compat} onChange={(e) => set("compat", e.target.value)} placeholder="z. B. Bambu Lab X1C" /></Field>
        <div className="row" style={{ justifyContent: "flex-end", gap: 10 }}><button className="btn btn-ghost" onClick={onClose}>Abbrechen</button><button className="btn btn-acc" onClick={() => onSave(f)}><Check size={15} />Speichern</button></div>
      </div>
    </Modal>
  );
}

/* ---------- PASSWÖRTER ---------- */
function Passwords({ db, api, me, setPrint }) {
  const [tab, setTab] = useState("server"); const isAdmin = me.role === "admin";
  return (
    <div className="fade">
      <SectionHead title="Passwort-Tresor" sub="Server-Infrastruktur &amp; private Zugänge" icon={<ShieldCheck size={22} color="#fbbf24" />} />
      <div className="card" style={{ padding: 12, marginBottom: 14, borderColor: "var(--ok)", background: "rgba(86,211,100,.07)" }}>
        <div className="row" style={{ color: "var(--ok)", fontWeight: 700, fontSize: 12.5 }}><ShieldCheck size={14} />Alle Passwörter werden serverseitig mit AES-256-GCM verschlüsselt gespeichert. Im Klartext sichtbar nur für berechtigte, eingeloggte Nutzer.</div>
      </div>
      <div className="row" style={{ gap: 8, marginBottom: 14 }}>
        <button className={"btn" + (tab === "server" ? " btn-acc" : "")} onClick={() => setTab("server")}><Server size={15} />Server ({db.serverPw.length})</button>
        <button className={"btn" + (tab === "user" ? " btn-acc" : "")} onClick={() => setTab("user")}><Users size={15} />Meine Passwörter ({(db.userPw[me.id] || []).length})</button>
      </div>
      {tab === "server" ? <ServerPw db={db} api={api} canEdit={isAdmin} setPrint={setPrint} /> : <UserPw db={db} api={api} me={me} setPrint={setPrint} />}
    </div>
  );
}
function ServerPw({ db, api, canEdit, setPrint }) {
  const [open, setOpen] = useState(false); const [edit, setEdit] = useState(null);
  const save = async (x) => { await api.upsert("serverPw", x); await api.refresh(); setOpen(false); setEdit(null); };
  const del = async (id) => { await api.remove("serverPw", id); await api.refresh(); };
  return (
    <>
      <div className="row" style={{ justifyContent: "flex-end", gap: 8, marginBottom: 12 }}>
        <button className="btn" onClick={() => setPrint({ kind: "server", list: db.serverPw })}><Printer size={15} />Notfall-Blatt drucken</button>
        {canEdit && <button className="btn btn-acc" onClick={() => { setEdit(null); setOpen(true); }}><Plus size={15} />Server hinzufügen</button>}
      </div>
      <div className="card scroll" style={{ overflow: "auto" }}>
        {db.serverPw.length === 0 ? <Empty icon={Server} text={canEdit ? "Keine Server-Zugänge" : "Nur Admins verwalten Server-Zugänge"} /> : (
          <table>
            <thead><tr><th>Dienst</th><th>Host / IP</th><th>Benutzer</th><th>Passwort</th><th>Protokoll</th>{canEdit && <th></th>}</tr></thead>
            <tbody>{db.serverPw.map((x) => (
              <tr key={x.id}>
                <td style={{ fontWeight: 700 }}>{x.name}</td>
                <td className="mono">{x.host}{x.port ? ":" + x.port : ""}</td>
                <td className="mono">{x.user}</td>
                <td><CredPeek user="••••••" pass={x.pass} /></td>
                <td><span className="chip">{x.protocol}</span></td>
                {canEdit && <td><RowActions onEdit={() => { setEdit(x); setOpen(true); }} onDel={() => del(x.id)} /></td>}
              </tr>))}</tbody>
          </table>
        )}
      </div>
      {open && <ServerForm db={db} initial={edit} onSave={save} onClose={() => { setOpen(false); setEdit(null); }} />}
    </>
  );
}
function ServerForm({ db, initial, onSave, onClose }) {
  const blank = { id: uid(), name: "", host: "", user: "", pass: "", port: "", protocol: "SSH", deviceId: "", notes: "" };
  const [f, setF] = useState(initial || blank); const set = (k, v) => setF((p) => ({ ...p, [k]: v }));
  return (
    <Modal title={initial ? "Server bearbeiten" : "Server-Zugang hinzufügen"} onClose={onClose} wide>
      <div className="grid">
        <G2><Field label="Dienst-Name *"><input value={f.name} onChange={(e) => set("name", e.target.value)} placeholder="z. B. Proxmox-Node 1" /></Field><Field label="Host / IP / URL"><input className="mono" value={f.host} onChange={(e) => set("host", e.target.value)} placeholder="192.168.1.2" /></Field></G2>
        <G2><Field label="Benutzer"><input className="mono" value={f.user} onChange={(e) => set("user", e.target.value)} placeholder="root" /></Field><Field label="Passwort / Key"><PwField value={f.pass} onChange={(v) => set("pass", v)} /></Field></G2>
        <G2><Field label="Port"><input className="mono" value={f.port} onChange={(e) => set("port", e.target.value)} placeholder="22" /></Field><Field label="Protokoll"><select value={f.protocol} onChange={(e) => set("protocol", e.target.value)}>{["SSH", "RDP", "Web-UI", "FTP/SFTP", "VNC", "API"].map((p) => <option key={p}>{p}</option>)}</select></Field></G2>
        <Field label="Verknüpftes Gerät (optional)"><select value={f.deviceId} onChange={(e) => set("deviceId", e.target.value)}><option value="">—</option>{db.devices.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select></Field>
        <Field label="Notizen / API-Keys"><textarea rows={2} value={f.notes} onChange={(e) => set("notes", e.target.value)} /></Field>
        <div className="row" style={{ justifyContent: "flex-end", gap: 10 }}><button className="btn btn-ghost" onClick={onClose}>Abbrechen</button><button className="btn btn-acc" onClick={() => f.name.trim() && onSave(f)}><Check size={15} />Speichern</button></div>
      </div>
    </Modal>
  );
}
function UserPw({ db, api, me, setPrint }) {
  const [open, setOpen] = useState(false); const [edit, setEdit] = useState(null);
  const list = db.userPw[me.id] || [];
  const save = async (x) => { await api.upsert("userPw", x); await api.refresh(); setOpen(false); setEdit(null); };
  const del = async (id) => { await api.remove("userPw", id); await api.refresh(); };
  return (
    <>
      <div className="card" style={{ padding: 10, marginBottom: 12, fontSize: 12.5, color: "var(--mut)" }}>
        <span className="row"><Shield size={13} />Privater Bereich – nur <b style={{ color: "var(--tx)", margin: "0 4px" }}>{me.name}</b> sieht diese Einträge. Admins sehen nur die Anzahl.</span>
      </div>
      <div className="row" style={{ justifyContent: "flex-end", gap: 8, marginBottom: 12 }}>
        <button className="btn" onClick={() => setPrint({ kind: "user", list, owner: me.name })}><Printer size={15} />Als PDF / drucken</button>
        <button className="btn btn-acc" onClick={() => { setEdit(null); setOpen(true); }}><Plus size={15} />Passwort hinzufügen</button>
      </div>
      <div className="card scroll" style={{ overflow: "auto" }}>
        {list.length === 0 ? <Empty icon={KeyRound} text="Noch keine Passwörter" /> : (
          <table>
            <thead><tr><th>Dienst</th><th>Benutzer / E-Mail</th><th>Passwort</th><th>URL</th><th></th></tr></thead>
            <tbody>{list.map((x) => (
              <tr key={x.id}>
                <td style={{ fontWeight: 700 }}>{x.service}</td>
                <td className="mono">{x.user}</td>
                <td><CredPeek user="••••••" pass={x.pass} /></td>
                <td>{x.url ? <a href={x.url.startsWith("http") ? x.url : "https://" + x.url} target="_blank" rel="noreferrer" style={{ color: "var(--acc2)" }}>{x.url}</a> : "—"}</td>
                <td><RowActions onEdit={() => { setEdit(x); setOpen(true); }} onDel={() => del(x.id)} /></td>
              </tr>))}</tbody>
          </table>
        )}
      </div>
      {open && <UserPwForm initial={edit} onSave={save} onClose={() => { setOpen(false); setEdit(null); }} />}
    </>
  );
}
function UserPwForm({ initial, onSave, onClose }) {
  const blank = { id: uid(), service: "", user: "", pass: "", url: "", notes: "" };
  const [f, setF] = useState(initial || blank); const set = (k, v) => setF((p) => ({ ...p, [k]: v }));
  return (
    <Modal title={initial ? "Passwort bearbeiten" : "Passwort hinzufügen"} onClose={onClose}>
      <div className="grid">
        <Field label="Dienst *"><input value={f.service} onChange={(e) => set("service", e.target.value)} placeholder="z. B. Gmail" /></Field>
        <Field label="Benutzer / E-Mail"><input value={f.user} onChange={(e) => set("user", e.target.value)} /></Field>
        <Field label="Passwort"><PwField value={f.pass} onChange={(v) => set("pass", v)} /></Field>
        <Field label="URL"><input value={f.url} onChange={(e) => set("url", e.target.value)} placeholder="https://…" /></Field>
        <Field label="Notizen"><textarea rows={2} value={f.notes} onChange={(e) => set("notes", e.target.value)} /></Field>
        <div className="row" style={{ justifyContent: "flex-end", gap: 10 }}><button className="btn btn-ghost" onClick={onClose}>Abbrechen</button><button className="btn btn-acc" onClick={() => f.service.trim() && onSave(f)}><Check size={15} />Speichern</button></div>
      </div>
    </Modal>
  );
}

/* ---------- ADMIN ---------- */
function Admin({ db, api, me }) {
  const [tab, setTab] = useState("cats");
  return (
    <div className="fade">
      <SectionHead title="Admin-Zentrale" sub="Kategorien, Marken &amp; Benutzer verwalten" icon={<Settings size={22} color="var(--acc)" />} action={<a className="btn" href="/api/export"><Download size={15} />Notfall-Export</a>} />
      <div className="row" style={{ gap: 8, marginBottom: 16 }}>
        <button className={"btn" + (tab === "cats" ? " btn-acc" : "")} onClick={() => setTab("cats")}><LayoutGrid size={15} />Kategorien</button>
        <button className={"btn" + (tab === "brands" ? " btn-acc" : "")} onClick={() => setTab("brands")}><Tag size={15} />Marken</button>
        <button className={"btn" + (tab === "users" ? " btn-acc" : "")} onClick={() => setTab("users")}><Users size={15} />Benutzer</button>
      </div>
      {tab === "cats" && <AdminCats db={db} api={api} />}
      {tab === "brands" && <AdminBrands db={db} api={api} />}
      {tab === "users" && <AdminUsers db={db} api={api} me={me} />}
    </div>
  );
}
function AdminCats({ db, api }) {
  const [open, setOpen] = useState(false); const [edit, setEdit] = useState(null);
  const save = async (c) => { await api.upsert("categories", c); await api.refresh(); setOpen(false); setEdit(null); };
  const del = async (id) => { const r = await api.remove("categories", id); if (!r.ok) { alert("Kategorie enthält noch Geräte – erst leeren."); return; } await api.refresh(); };
  return (
    <>
      <div className="row" style={{ justifyContent: "flex-end", marginBottom: 12 }}><button className="btn btn-acc" onClick={() => { setEdit(null); setOpen(true); }}><Plus size={15} />Neue Kategorie</button></div>
      <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fill,minmax(220px,1fr))" }}>
        {db.categories.map((c) => { const Ico = ICONS[c.icon] || Box; return (
          <div key={c.id} className="card" style={{ padding: 14 }}>
            <div className="row" style={{ justifyContent: "space-between" }}>
              <div className="row"><div style={{ width: 34, height: 34, borderRadius: 9, display: "grid", placeItems: "center", background: c.color + "22", border: `1px solid ${c.color}55` }}><Ico size={17} color={c.color} /></div><b>{c.name}</b></div>
              <RowActions onEdit={() => { setEdit(c); setOpen(true); }} onDel={() => del(c.id)} />
            </div>
            <div className="row" style={{ marginTop: 8, gap: 6, flexWrap: "wrap" }}>{c.pc && <span className="chip" style={{ color: "var(--acc)" }}><Cpu size={11} />PC-Felder</span>}{(c.custom || []).map((cf) => <span key={cf} className="chip">{cf}</span>)}</div>
          </div>); })}
      </div>
      {open && <CatForm initial={edit} onSave={save} onClose={() => { setOpen(false); setEdit(null); }} />}
    </>
  );
}
function CatForm({ initial, onSave, onClose }) {
  const blank = { id: "cat_" + uid(), name: "", icon: "box", color: "#ffb454", pc: false, custom: [] };
  const [f, setF] = useState(initial ? { ...initial, custom: [...(initial.custom || [])] } : blank);
  const [cf, setCf] = useState(""); const set = (k, v) => setF((p) => ({ ...p, [k]: v }));
  const palette = ["#ffb454", "#46d3e6", "#a78bfa", "#4ade80", "#f472b6", "#fbbf24", "#60a5fa", "#34d399", "#fb7185", "#22d3ee"];
  return (
    <Modal title={initial ? "Kategorie bearbeiten" : "Neue Kategorie"} onClose={onClose}>
      <div className="grid">
        <Field label="Name *"><input value={f.name} onChange={(e) => set("name", e.target.value)} placeholder="z. B. Drohnen" /></Field>
        <Field label="Symbol"><div className="row" style={{ gap: 8, flexWrap: "wrap" }}>{Object.keys(ICONS).map((k) => { const I = ICONS[k]; return (<button key={k} className="btn" style={{ padding: 9, borderColor: f.icon === k ? "var(--acc)" : "var(--bd)" }} onClick={() => set("icon", k)}><I size={17} /></button>); })}</div></Field>
        <Field label="Farbe"><div className="row" style={{ gap: 8, flexWrap: "wrap" }}>{palette.map((c) => (<button key={c} onClick={() => set("color", c)} style={{ width: 28, height: 28, borderRadius: 8, background: c, border: f.color === c ? "2px solid #fff" : "2px solid transparent" }} />))}</div></Field>
        <label className="row" style={{ cursor: "pointer", gap: 8 }}><input type="checkbox" style={{ width: "auto" }} checked={f.pc} onChange={(e) => set("pc", e.target.checked)} /><span style={{ textTransform: "none", letterSpacing: 0, color: "var(--tx)", fontWeight: 600 }}>PC-Spezifikationen aktivieren (CPU, RAM, GPU, OS)</span></label>
        <Field label="Eigene Zusatzfelder">
          <div className="row" style={{ gap: 8 }}><input value={cf} onChange={(e) => setCf(e.target.value)} placeholder="z. B. Düsendurchmesser" onKeyDown={(e) => { if (e.key === "Enter" && cf.trim()) { set("custom", [...f.custom, cf.trim()]); setCf(""); } }} /><button className="btn" onClick={() => { if (cf.trim()) { set("custom", [...f.custom, cf.trim()]); setCf(""); } }}><Plus size={15} /></button></div>
          <div className="row" style={{ gap: 6, flexWrap: "wrap", marginTop: 8 }}>{f.custom.map((x, i) => (<span key={i} className="chip">{x}<button className="btn-ghost" style={{ padding: 0 }} onClick={() => set("custom", f.custom.filter((_, j) => j !== i))}><X size={12} /></button></span>))}</div>
        </Field>
        <div className="row" style={{ justifyContent: "flex-end", gap: 10 }}><button className="btn btn-ghost" onClick={onClose}>Abbrechen</button><button className="btn btn-acc" onClick={() => f.name.trim() && onSave(f)}><Check size={15} />Speichern</button></div>
      </div>
    </Modal>
  );
}
function AdminBrands({ db, api }) {
  const [n, setN] = useState(""); const [c, setC] = useState("#46d3e6");
  const add = async () => { if (!n.trim()) return; if (db.brands.some((b) => b.n.toLowerCase() === n.trim().toLowerCase())) return; await api.upsert("brands", { id: uid(), n: n.trim(), c }); await api.refresh(); setN(""); };
  const del = async (b) => { await api.remove("brands", b.id); await api.refresh(); };
  return (
    <>
      <div className="card" style={{ padding: 14, marginBottom: 14 }}>
        <div className="row" style={{ gap: 10, alignItems: "flex-end" }}>
          <div style={{ flex: 1 }}><Field label="Neue Marke"><input value={n} onChange={(e) => setN(e.target.value)} placeholder="Markenname" onKeyDown={(e) => e.key === "Enter" && add()} /></Field></div>
          <div><Field label="Farbe"><input type="color" value={c} onChange={(e) => setC(e.target.value)} style={{ width: 52, height: 38, padding: 4 }} /></Field></div>
          <button className="btn btn-acc" onClick={add}><Plus size={15} />Hinzufügen</button>
        </div>
      </div>
      <div className="card" style={{ padding: 16 }}>
        <div className="row" style={{ gap: 9, flexWrap: "wrap" }}>{db.brands.map((b) => (<span key={b.id || b.n} className="brandbadge" style={{ background: b.c, color: b.t || "#fff", paddingRight: 4 }}>{b.n}<button className="btn-ghost" style={{ padding: "0 2px", color: "inherit", opacity: .7 }} onClick={() => del(b)}><X size={12} /></button></span>))}</div>
      </div>
    </>
  );
}
function AdminUsers({ db, api, me }) {
  const setRole = async (id, role) => { await api.setRole(id, role); await api.refresh(); };
  const del = async (id) => { if (id === me.id) return; if (!confirm("Benutzer löschen?")) return; await api.delUser(id); await api.refresh(); };
  const [open, setOpen] = useState(false);
  return (<>
    <div className="row" style={{ justifyContent: "flex-end", marginBottom: 12 }}><button className="btn btn-acc" onClick={() => setOpen(true)}><Plus size={15} />Benutzer anlegen</button></div>
    {open && <NewUser api={api} onClose={() => setOpen(false)} />}
    <div className="card scroll" style={{ overflow: "auto" }}>
      <table>
        <thead><tr><th>Benutzer</th><th>Rolle</th><th>Passwörter</th><th>Erstellt</th><th></th></tr></thead>
        <tbody>{db.users.map((u) => (
          <tr key={u.id}>
            <td><b>{u.name}</b> <span className="mono" style={{ color: "var(--dim)", fontSize: 11 }}>@{u.username}</span>{u.id === me.id && <span className="chip" style={{ marginLeft: 8 }}>Du</span>}</td>
            <td><select value={u.role} onChange={(e) => setRole(u.id, e.target.value)} style={{ width: 150 }} disabled={u.id === me.id}><option value="admin">Administrator</option><option value="standard">Standard</option><option value="guest">Gast (nur lesen)</option></select></td>
            <td className="mono">{(db.userPwCounts && db.userPwCounts[u.id]) || 0} gespeichert</td>
            <td className="mono" style={{ color: "var(--mut)" }}>{u.createdAt}</td>
            <td>{u.id !== me.id && <button className="btn btn-dng" style={{ padding: 7 }} onClick={() => del(u.id)}><Trash2 size={15} /></button>}</td>
          </tr>))}</tbody>
      </table>
    </div>
  </>);
}
function NewUser({ api, onClose }) {
  const [f, setF] = useState({ name: "", username: "", password: "" }); const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);
  const set = (k, v) => setF((p) => ({ ...p, [k]: v }));
  const save = async () => {
    setErr(""); setBusy(true);
    try {
      const r = await fetch("/api/register", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(f) });
      if (!r.ok) { setErr((await r.json()).error); return; }
      await api.refresh(); onClose();
    } catch { setErr("Server nicht erreichbar."); } finally { setBusy(false); }
  };
  return (
    <Modal title="Benutzer anlegen" onClose={onClose}>
      <div className="grid">
        <Field label="Anzeigename"><input value={f.name} onChange={(e) => set("name", e.target.value)} /></Field>
        <Field label="Benutzername *"><input value={f.username} onChange={(e) => set("username", e.target.value)} /></Field>
        <Field label="Passwort * (mindestens 8 Zeichen)"><PwField value={f.password} onChange={(v) => set("password", v)} /></Field>
        <ErrorNote>{err}</ErrorNote>
        <FormButtons onClose={onClose} onSave={save} busy={busy} />
      </div>
    </Modal>
  );
}

/* ---------- DRUCK ---------- */
function PrintRoot({ print }) {
  if (!print) return <div id="print-root" />;
  const date = new Date().toLocaleString("de-DE");
  const tdP = { border: "1px solid #ccc", padding: "6px 8px" };
  return (
    <div id="print-root">
      <h1 style={{ fontSize: 22, marginBottom: 2 }}>{print.kind === "server" ? "Notfall-Infrastruktur-Blatt (Break-Glass)" : `Passwort-Liste · ${print.owner}`}</h1>
      <div style={{ fontSize: 12, color: "#555", marginBottom: 16 }}>HausLab · Erstellt am {date} · Vertraulich</div>
      <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12 }}>
        <thead><tr>{(print.kind === "server" ? ["Dienst", "Host:Port", "Protokoll", "Benutzer", "Passwort", "Notizen"] : ["Dienst", "Benutzer / E-Mail", "Passwort", "URL"]).map((h) => (<th key={h} style={{ border: "1px solid #ccc", padding: "6px 8px", textAlign: "left", background: "#f2f2f2" }}>{h}</th>))}</tr></thead>
        <tbody>{print.list.map((x) => print.kind === "server" ? (
          <tr key={x.id}><td style={tdP}>{x.name}</td><td style={tdP}>{x.host}{x.port ? ":" + x.port : ""}</td><td style={tdP}>{x.protocol}</td><td style={tdP}>{x.user}</td><td style={{ ...tdP, fontFamily: "monospace" }}>{x.pass}</td><td style={tdP}>{x.notes}</td></tr>
        ) : (
          <tr key={x.id}><td style={tdP}>{x.service}</td><td style={tdP}>{x.user}</td><td style={{ ...tdP, fontFamily: "monospace" }}>{x.pass}</td><td style={tdP}>{x.url}</td></tr>
        ))}</tbody>
      </table>
      <div style={{ marginTop: 18, fontSize: 11, color: "#888" }}>Dieses Blatt enthält sensible Zugangsdaten. Sicher aufbewahren (z. B. im Safe).</div>
    </div>
  );
}

/* ---------- INVENTAR-ÜBERSICHT ---------- */
function Inventory({ db, go }) {
  const counts = {}; db.categories.forEach((c) => (counts[c.id] = db.devices.filter((d) => d.categoryId === c.id).length));
  return (
    <div className="fade">
      <SectionHead title="Geräte-Inventar" sub={`${db.devices.length} Geräte in ${db.categories.length} Kategorien`} icon={<Boxes size={22} color="var(--acc)" />} />
      <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fill,minmax(200px,1fr))" }}>
        {db.categories.map((c, i) => { const Ico = ICONS[c.icon] || Box; return (
          <button key={c.id} className="card tile" style={{ padding: 18, textAlign: "left", animationDelay: `${i * 25}ms` }} onClick={() => go({ view: "category", catId: c.id })}>
            <div className="row" style={{ justifyContent: "space-between" }}>
              <div style={{ width: 44, height: 44, borderRadius: 12, display: "grid", placeItems: "center", background: c.color + "22", border: `1px solid ${c.color}55` }}><Ico size={22} color={c.color} /></div>
              <span style={{ fontFamily: "var(--disp)", fontSize: 28, fontWeight: 800, color: c.color }}>{counts[c.id]}</span>
            </div>
            <div style={{ fontWeight: 700, marginTop: 12 }}>{c.name}</div>
            {c.pc && <span className="chip" style={{ marginTop: 6, color: "var(--acc)" }}><Cpu size={11} />Spezifikationen</span>}
          </button>); })}
      </div>
    </div>
  );
}

/* ---------- APP-SHELL ---------- */
function Shell({ me }) {
  const [db, setDb] = useState(null);
  const [nav, setNav] = useState({ view: "dashboard" });
  const [q, setQ] = useState("");
  const go = useCallback((n) => { setQ(""); setNav(n); window.scrollTo(0, 0); }, []);
  const [print, setPrint] = useState(null);
  const [err, setErr] = useState("");

  const refresh = useCallback(async () => {
    try { const r = await fetch("/api/data"); if (!r.ok) throw new Error(); setDb(await r.json()); }
    catch { setErr("Daten konnten nicht geladen werden."); }
  }, []);

  useEffect(() => { refresh(); }, [refresh]);
  useEffect(() => { if (print) { const t = setTimeout(() => { window.print(); setPrint(null); }, 80); return () => clearTimeout(t); } }, [print]);

  const api = useMemo(() => ({
    refresh,
    upsert: (type, obj) => fetch(`/api/resource/${type}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(obj) }),
    remove: (type, id) => fetch(`/api/resource/${type}/${id}`, { method: "DELETE" }),
    setRole: (id, role) => fetch(`/api/users/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ role }) }),
    delUser: (id) => fetch(`/api/users/${id}`, { method: "DELETE" }),
  }), [refresh]);

  if (err) return <div style={{ position: "relative", zIndex: 1, display: "grid", placeItems: "center", minHeight: "100vh", color: "var(--dng)" }}>{err}</div>;
  if (!db) return <div style={{ position: "relative", zIndex: 1, display: "grid", placeItems: "center", minHeight: "100vh", color: "var(--mut)" }}>Lade Zentrale…</div>;

  const canEdit = me.role === "admin" || me.role === "standard";
  const owners = db.users;
  const NAV = [
    { id: "dashboard", label: "Dashboard", icon: LayoutGrid },
    { id: "network", label: "Netzwerk & IPs", icon: Network },
    { id: "inventory", label: "Geräte-Inventar", icon: Boxes },
    { id: "places", label: "Wohnungen & Räume", icon: House },
    { id: "guides", label: "Anleitungen", icon: BookOpen },
    { id: "licenses", label: "Lizenz- & Abo-Manager", icon: KeyRound },
    { id: "studio", label: "3D-Druck Studio", icon: BoxesIcon },
    { id: "lan", label: "LAN-Kabel", icon: Cable },
    { id: "video", label: "HDMI / DisplayPort", icon: MonitorSmartphone },
    { id: "passwords", label: "Passwort-Tresor", icon: ShieldCheck },
  ];
  const device = nav.view === "device" ? db.devices.find((d) => d.id === nav.id) : null;
  const common = { db, api, canEdit, go };
  const cat = nav.view === "category" ? db.categories.find((c) => c.id === nav.catId) : null;

  return (
    <>
      <PrintRoot print={print} />
      <div className="screen-only shell">
        <aside className="side">
          <div className="row" style={{ gap: 11, marginBottom: 22 }}>
            <div style={{ width: 38, height: 38, borderRadius: 11, background: "var(--acc)", display: "grid", placeItems: "center" }}><Boxes size={21} color="#1a1206" /></div>
            <div><div style={{ fontFamily: "var(--disp)", fontWeight: 800, fontSize: 17 }}>HausLab</div><div style={{ fontSize: 10.5, color: "var(--mut)" }}>Inventar-Zentrale</div></div>
          </div>
          <div style={{ position: "relative", marginBottom: 12 }}>
            <Search size={15} style={{ position: "absolute", left: 11, top: 11, color: "var(--dim)" }} />
            <input aria-label="Alles durchsuchen" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name, IP, MAC …" style={{ paddingLeft: 34 }} />
          </div>
          <nav className="nav scroll">
            {NAV.map((n) => { const active = nav.view === n.id || (n.id === "inventory" && ["category", "device"].includes(nav.view)); return (
              <div key={n.id} className={"navitem" + (active ? " on" : "")} onClick={() => go({ view: n.id })}><n.icon size={17} />{n.label}<span className="navdot" /></div>); })}
            {me.role === "admin" && (
              <div className={"navitem" + (nav.view === "admin" ? " on" : "")} onClick={() => go({ view: "admin" })} ><Settings size={17} />Admin-Zentrale<span className="navdot" /></div>)}
          </nav>
          <div className="card" style={{ padding: 11, marginTop: 12 }}>
            <div className="row" style={{ justifyContent: "space-between" }}>
              <div style={{ overflow: "hidden" }}>
                <div style={{ fontWeight: 700, fontSize: 13, whiteSpace: "nowrap", textOverflow: "ellipsis", overflow: "hidden" }}>{me.name}</div>
                <div style={{ fontSize: 10.5, color: "var(--mut)" }}>{roleLabel(me.role)}</div>
              </div>
              <button className="btn-ghost" style={{ padding: 7, borderRadius: 8 }} onClick={() => signOut()} title="Abmelden"><LogOut size={16} /></button>
            </div>
          </div>
        </aside>
        <main className="main">
          {q.trim() ? <SearchView db={db} q={q} go={go} /> : <>
          {nav.view === "dashboard" && <Dashboard db={db} me={me} go={go} />}
          {nav.view === "inventory" && <Inventory db={db} go={go} />}
          {nav.view === "category" && cat && <CategoryView db={db} api={api} cat={cat} canEdit={canEdit} owners={owners} go={go} />}
          {nav.view === "licenses" && <LicenseView db={db} api={api} canEdit={canEdit} owners={owners} />}
          {nav.view === "studio" && <Studio db={db} api={api} canEdit={canEdit} />}
          {nav.view === "lan" && <CableView db={db} api={api} kind="lan" canEdit={canEdit} />}
          {nav.view === "video" && <CableView db={db} api={api} kind="video" canEdit={canEdit} />}
          {nav.view === "passwords" && <Passwords db={db} api={api} me={me} setPrint={setPrint} />}
          {nav.view === "admin" && me.role === "admin" && <Admin db={db} api={api} me={me} />}
          {nav.view === "network" && <NetworkView {...common} me={me} startId={nav.id} />}
          {nav.view === "places" && <PlacesView {...common} />}
          {nav.view === "guides" && <GuidesView key={nav.id || "all"} {...common} startId={nav.id} />}
          {device && <DeviceView key={device.id} {...common} device={device} owners={owners} DeviceForm={DeviceForm} />}
          </>}
        </main>
      </div>
    </>
  );
}

/* ---------- WURZEL ---------- */
export default function App() {
  const { data: session, status } = useSession();
  if (status === "loading") return <div style={{ position: "relative", zIndex: 1, display: "grid", placeItems: "center", minHeight: "100vh", color: "var(--mut)" }}>Lade…</div>;
  if (!session) return <Auth />;
  return <Shell me={session.user} />;
}

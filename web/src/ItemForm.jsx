import React, { useId, useState } from "react";
import { Plus } from "lucide-react";
import { TYPES, STATUS, CONDITIONS, PLANS } from "../../shared/catalog.js";
import { api, Dialog, Err, Field, go, ItemPicks, ItemSelect, SaveButtons, TypeIcon, useAction, useApp } from "./ui.jsx";

export function SpecFields({ type, specs, set }) {
  const base = useId();
  return <div className="cols">{TYPES[type].fields.map((x) => {
    const v = specs[x.key] ?? "", on = (e) => set(x.key, e.target.value), id = base + x.key;
    if (x.type === "multi") return <div className="field" key={x.key}><span>{x.label}</span><div className="row wrap" style={{ gap: 6 }}>{x.options.map((o) => { const l = v || [], hit = l.includes(o); return <button type="button" key={o} className="tab" aria-pressed={hit} onClick={() => set(x.key, hit ? l.filter((y) => y !== o) : [...l, o])}>{o}</button>; })}</div></div>;
    return <Field key={x.key} label={x.label + (x.unit ? ` (${x.unit})` : "")}>{x.type === "select" ? <select value={v} onChange={on}><option value="">—</option>{x.options.map((o) => <option key={o}>{o}</option>)}</select>
      : <><input type={x.type === "date" ? "date" : "text"} inputMode={x.type === "number" ? "decimal" : undefined} value={v} onChange={on} placeholder={x.placeholder} list={x.suggestions ? id : undefined} />{x.suggestions && <datalist id={id}>{x.suggestions.map((s) => <option key={s} value={s} />)}</datalist>}</>}</Field>;
  })}</div>;
}

const addYears = (date, n) => { const [y, m, d] = date.split("-").map(Number); const t = new Date(Date.UTC(y + n, m - 1, d)); return t.toISOString().slice(0, 10); };

export function ItemForm({ initial, types, onClose, onSaved }) {
  const { data } = useApp(), { run, err, busy } = useAction(), isNew = !initial.id;
  const [f, setF] = useState(() => ({ name: "", brand: "", model: "", serial: "", status: "aktiv", bought_at: "", price: "", shop: "", warranty_until: "", url: "", notes: "", room_id: "", parent_id: "", uplink_id: "", uplink_port: "", legacy: 0, year: "", condition: "", plan: "", power_w: "", power_h: "", standby_w: "", device_ids: [], ...Object.fromEntries(Object.entries(initial).map(([k, v]) => [k, v ?? ""])), specs: { ...initial.specs } }));
  const set = (k, v) => setF((p) => ({ ...p, [k]: v })), on = (k) => (e) => set(k, e.target.value);
  const def = TYPES[f.type];

  if (!f.type) return <Dialog title="Was möchtest du eintragen?" onClose={onClose}><div className="pickgrid">{types.map((t) => <button key={t} onClick={() => set("type", t)}><TypeIcon type={t} />{TYPES[t].label}</button>)}<button onClick={() => go("/einstellungen")}><Plus size={20} />Eigene Kategorie</button></div></Dialog>;

  const others = data.items.filter((i) => i.id !== f.id && i.status !== "verkauft");
  const software = def.area === "software", stock = !!def.stock, fits = stock && def.area === "druck3d", printers = data.items.filter((i) => i.type === "drucker3d" && i.id !== f.id);
  const save = async () => {
    const body = { ...f };
    // Unveränderten Status weglassen: dann passt ihn der Server beim Ein- und Ausbau an
    if (!isNew && f.status === initial.status) delete body.status;
    if (!software) delete body.device_ids;
    const r = await run(() => (isNew ? api("POST", "/items", body) : api("PATCH", `/items/${f.id}`, body)));
    if (r) onSaved ? onSaved(r) : onClose();
  };
  return (
    <Dialog title={isNew ? `${def.label} eintragen` : `${initial.name} bearbeiten`} onClose={onClose} onSubmit={save} footer={<SaveButtons onClose={onClose} busy={busy} />}>
      <fieldset>
        <Field label="Name *"><input autoFocus required value={f.name} onChange={on("name")} /></Field>
        <div className="cols"><Field label="Marke"><input value={f.brand} onChange={on("brand")} list="marken" /></Field><Field label="Modell"><input value={f.model} onChange={on("model")} /></Field>
          <Field label="Status"><select value={f.status} onChange={on("status")}>{Object.entries(STATUS).filter(([k]) => (k !== "geplant" || def.build) && (k !== "wunsch" || !def.build)).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field></div>
        <datalist id="marken">{[...new Set(data.items.map((i) => i.brand).filter(Boolean))].map((b) => <option key={b} value={b} />)}</datalist>
      </fieldset>
      {def.fields.length > 0 && <fieldset><legend>Technische Daten</legend><SpecFields type={f.type} specs={f.specs} set={(k, v) => setF((p) => ({ ...p, specs: { ...p.specs, [k]: v } }))} /></fieldset>}
      {software && data.items.some((i) => i.type !== "software") && <fieldset><legend>Installiert auf</legend><ItemPicks value={f.device_ids || []} onChange={(v) => set("device_ids", v)} items={others.filter((i) => ["pc", "laptop", "handy", "tablet", "server", "vm"].includes(i.type))} /></fieldset>}
      <fieldset><legend>{f.legacy ? "Alte Hardware" : "Kauf & Garantie"}</legend>
        {!software && <label className="row"><input type="checkbox" checked={!!f.legacy} onChange={(e) => set("legacy", e.target.checked ? 1 : 0)} />Alte Hardware ohne Rechnung und Garantie</label>}
        {f.legacy ? <div className="cols"><Field label="Baujahr (ungefähr)"><input inputMode="numeric" value={f.year} onChange={on("year")} placeholder="z. B. 2012" /></Field>
          <Field label="Zustand"><select value={f.condition} onChange={on("condition")}><option value="">—</option>{Object.entries(CONDITIONS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
          <Field label="Was soll damit passieren?"><select value={f.plan} onChange={on("plan")}><option value="">Noch offen</option>{Object.entries(PLANS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
          <Field label="Seriennummer"><input className="mono" value={f.serial} onChange={on("serial")} /></Field></div> : <div className="cols"><Field label="Gekauft am"><input type="date" value={f.bought_at} onChange={on("bought_at")} /></Field><Field label={f.specs.license === "Abo" ? "Preis pro Zahlung (€)" : "Preis (€)"}><input inputMode="decimal" value={f.price} onChange={on("price")} /></Field><Field label="Händler"><input value={f.shop} onChange={on("shop")} /></Field>
          {!software && <div className="field"><Field label="Garantie bis"><input type="date" value={f.warranty_until} onChange={on("warranty_until")} /></Field>{f.bought_at && <div className="row" style={{ gap: 6 }}>{[2, 3, 5].map((n) => <button type="button" key={n} className="btn sm bare" onClick={() => set("warranty_until", addYears(f.bought_at, n))}>{n} Jahre</button>)}</div>}</div>}
          {!software && <Field label="Seriennummer"><input className="mono" value={f.serial} onChange={on("serial")} /></Field>}</div>}
      </fieldset>
      {fits && <fieldset><Field label="Passt zu Drucker" hint={printers.length ? "" : "Trage zuerst deinen 3D-Drucker ein, dann kannst du ihn hier wählen."}><ItemSelect value={f.parent_id} onChange={(v) => set("parent_id", v)} items={printers} /></Field></fieldset>}
      {!software && <details open={!!(f.room_id || (!fits && f.parent_id) || f.uplink_id)}><summary>Ort & Verbindung</summary><div className="cols">
        <Field label="Raum"><select value={f.room_id} onChange={on("room_id")}><option value="">—</option>{data.sites.map((s) => <optgroup key={s.id} label={s.name}>{data.rooms.filter((r) => r.site_id === s.id).map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</optgroup>)}</select></Field>
        {!fits && <Field label={def.part ? "Steckt in" : f.type === "vm" ? "Läuft auf" : "Gehört zu"}><ItemSelect value={f.parent_id} onChange={(v) => set("parent_id", v)} items={others.filter((i) => (def.part || f.type === "vm" ? TYPES[i.type].build || i.type === "laptop" || (f.type === "vm" && i.type === "vm") || (f.type === "drive" && TYPES[i.type].area === "geraete") : !TYPES[i.type].part && !TYPES[i.type].stock && i.type !== "software"))} /></Field>}
        {!stock && !def.part && <><Field label="Im Netzwerk angeschlossen an"><ItemSelect value={f.uplink_id} onChange={(v) => set("uplink_id", v)} items={others.filter((i) => ["fritz", "switch"].includes(i.type))} /></Field><Field label="Port / WLAN"><input value={f.uplink_port} onChange={on("uplink_port")} placeholder="z. B. Port 8 oder WLAN" /></Field></>}
      </div></details>}
      {!software && !stock && !def.part && f.type !== "vm" && <details open={!!(f.power_w || f.standby_w)}><summary>Strom</summary><div className="cols"><Field label="Verbrauch im Betrieb (W)"><input inputMode="decimal" value={f.power_w} onChange={on("power_w")} /></Field><Field label="Stunden pro Tag an" hint={["server", "fritz", "switch", "kamera"].includes(f.type) ? "Läuft es immer, trag 24 ein." : ""}><input inputMode="decimal" value={f.power_h} onChange={on("power_h")} /></Field><Field label="Verbrauch im Standby (W)"><input inputMode="decimal" value={f.standby_w} onChange={on("standby_w")} /></Field></div></details>}
      <fieldset><Field label={software ? "Webseite / Download" : "Adresse im Browser"}><input value={f.url} onChange={on("url")} placeholder={software ? "https://…" : "https://192.168.178.10:8006"} /></Field><Field label="Notizen"><textarea rows={3} value={f.notes} onChange={on("notes")} /></Field></fieldset>
      <Err>{err}</Err>
    </Dialog>
  );
}

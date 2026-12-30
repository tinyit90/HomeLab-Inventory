"use client";
import React, { useState } from "react";
import { House, Plus } from "lucide-react";
import { uid, Modal, Field, Empty, SectionHead, RowActions, ErrorNote, FormButtons, useSaver } from "./ui";

export default function PlacesView({ db, api, canEdit, go }) {
  const [form, setForm] = useState(null);
  const del = async (type, id) => { await api.remove(type, id); await api.refresh(); };
  const noRoom = db.devices.filter((d) => !d.roomId);
  const Devices = ({ list }) => <div className="row" style={{ flexWrap: "wrap", gap: 6, marginTop: 8 }}>{list.length ? list.map((d) => <button key={d.id} className="chip" onClick={() => go({ view: "device", id: d.id })}>{d.name}</button>) : <span style={{ fontSize: 12.5, color: "var(--dim)" }}>keine Geräte</span>}</div>;
  return (
    <div className="fade">
      <SectionHead title="Wohnungen & Räume" sub="Wo steht welches Gerät?" icon={<House size={22} color="var(--ok)" />} action={canEdit && <button className="btn btn-acc" onClick={() => setForm({ type: "sites" })}><Plus size={15} />Wohnung</button>} />
      {db.sites.length === 0 && <div className="card"><Empty icon={House} text="Noch keine Wohnung angelegt" hint="Lege zuerst deine beiden Wohnungen an, danach die Räume darin." /></div>}
      {db.sites.map((s) => { const rooms = db.rooms.filter((r) => r.siteId === s.id); return (
        <section key={s.id} style={{ marginBottom: 26 }}>
          <div className="row" style={{ justifyContent: "space-between", marginBottom: 10 }}>
            <h2 style={{ fontSize: 18 }}>{s.name}</h2>
            {canEdit && <div className="row"><button className="btn" onClick={() => setForm({ type: "rooms", siteId: s.id })}><Plus size={15} />Raum</button><RowActions onEdit={() => setForm({ type: "sites", ...s })} onDel={() => del("sites", s.id)} /></div>}
          </div>
          {db.networks.filter((n) => n.siteId === s.id).map((n) => <button key={n.id} className="chip mono" style={{ marginBottom: 10, marginRight: 6 }} onClick={() => go({ view: "network", id: n.id })}>{n.name} · {n.cidr}</button>)}
          <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fill,minmax(250px,1fr))" }}>
            {rooms.map((r) => <div key={r.id} className="card" style={{ padding: 14 }}>
              <div className="row" style={{ justifyContent: "space-between" }}><b>{r.name}</b>{canEdit && <RowActions onEdit={() => setForm({ type: "rooms", ...r })} onDel={() => del("rooms", r.id)} />}</div>
              <Devices list={db.devices.filter((d) => d.roomId === r.id)} />
            </div>)}
          </div>
          {rooms.length === 0 && <div style={{ color: "var(--mut)", fontSize: 13 }}>Noch keine Räume.</div>}
        </section>); })}
      {db.sites.length > 0 && noRoom.length > 0 && <section><h2 style={{ fontSize: 18 }}>Ohne Raum</h2><Devices list={noRoom} /></section>}
      {form && <NameForm api={api} initial={form} onClose={() => setForm(null)} />}
    </div>
  );
}

function NameForm({ api, initial, onClose }) {
  const { type, ...rest } = initial; const isSite = type === "sites";
  const [f, setF] = useState({ id: uid(), name: "", ...rest });
  const { save, err, busy } = useSaver(api, type, onClose);
  return (
    <Modal title={`${isSite ? "Wohnung" : "Raum"} ${rest.id ? "umbenennen" : "anlegen"}`} onClose={onClose}>
      <div className="grid">
        <Field label="Name *"><input autoFocus value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} onKeyDown={(e) => e.key === "Enter" && save(f)} placeholder={isSite ? "z. B. Wohnung 1" : "z. B. Keller Rack"} /></Field>
        <ErrorNote>{err}</ErrorNote>
        <FormButtons onClose={onClose} onSave={() => save(f)} busy={busy} />
      </div>
    </Modal>
  );
}

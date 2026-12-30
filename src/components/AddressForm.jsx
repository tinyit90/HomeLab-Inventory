"use client";
import React, { useState } from "react";
import { uid, Modal, Field, G2, ErrorNote, FormButtons, useSaver } from "./ui";
import { nextFree } from "@/lib/ip";

export const ASSIGN = { static: "fest am Gerät", reserved: "reserviert im Router", dhcp: "automatisch (DHCP)" };

export default function AddressForm({ db, api, initial, onClose }) {
  const [f, setF] = useState({ id: uid(), ip: "", mac: "", hostname: "", label: "", assign: "static", notes: "", networkId: db.networks[0]?.id || "", deviceId: "", ...Object.fromEntries(Object.entries(initial || {}).map(([k, v]) => [k, v ?? ""])) });
  const set = (k, v) => setF((p) => ({ ...p, [k]: v }));
  const { save, err, busy } = useSaver(api, "addresses", onClose);
  const net = db.networks.find((n) => n.id === f.networkId);
  const free = net && nextFree(net, db.addresses.filter((a) => a.networkId === net.id));
  return (
    <Modal title={initial?.id ? "Adresse bearbeiten" : "Adresse eintragen"} onClose={onClose} wide>
      <div className="grid">
        <G2>
          <Field label="Netz *"><select value={f.networkId} onChange={(e) => set("networkId", e.target.value)}>{db.networks.map((n) => <option key={n.id} value={n.id}>{n.name} ({n.cidr})</option>)}</select></Field>
          <Field label="Gerät"><select value={f.deviceId} onChange={(e) => set("deviceId", e.target.value)}><option value="">— keinem Gerät zugeordnet —</option>{[...db.devices].sort((a, b) => a.name.localeCompare(b.name, "de")).map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select></Field>
          <div>
            <Field label="IP-Adresse"><input className="mono" value={f.ip} onChange={(e) => set("ip", e.target.value)} placeholder="192.168.178.20" /></Field>
            {free && f.ip !== free && <button className="btn btn-ghost" style={{ padding: "4px 6px", marginTop: 4 }} onClick={() => set("ip", free)}>Freie IP nehmen: {free}</button>}
          </div>
          <Field label="MAC-Adresse"><input className="mono" value={f.mac} onChange={(e) => set("mac", e.target.value)} placeholder="AA:BB:CC:11:22:33" /></Field>
          <Field label="Vergabe"><select value={f.assign} onChange={(e) => set("assign", e.target.value)}>{Object.entries(ASSIGN).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
          <Field label="Anschluss"><input value={f.label} onChange={(e) => set("label", e.target.value)} placeholder="z. B. LAN, WLAN, iDRAC" /></Field>
          <Field label="Hostname"><input className="mono" value={f.hostname} onChange={(e) => set("hostname", e.target.value)} /></Field>
          <Field label="Notiz"><input value={f.notes} onChange={(e) => set("notes", e.target.value)} /></Field>
        </G2>
        <ErrorNote>{err}</ErrorNote>
        <FormButtons onClose={onClose} onSave={() => save(f)} busy={busy} />
      </div>
    </Modal>
  );
}

"use client";
import React, { useState } from "react";
import { Network, Plus, Router, Pencil, Trash2 } from "lucide-react";
import { uid, Modal, Field, G2, Empty, SectionHead, RowActions, SearchBar, CopyText, ErrorNote, FormButtons, useSaver, ipSort } from "./ui";
import AddressForm from "./AddressForm";
import FritzImport from "./FritzImport";
import { parseCidr, intToIp, ipToInt, inDhcp, nextFree } from "@/lib/ip";

const SHORT = { static: "fest", reserved: "reserviert", dhcp: "DHCP" };

export default function NetworkView({ db, api, me, canEdit, go, startId }) {
  const [sel, setSel] = useState(startId); const [q, setQ] = useState("");
  const [netForm, setNetForm] = useState(null); const [addrForm, setAddrForm] = useState(null); const [fritz, setFritz] = useState(false);
  const net = db.networks.find((n) => n.id === sel) || db.networks[0];
  const addrs = net ? db.addresses.filter((a) => a.networkId === net.id).sort(ipSort) : [];
  const deviceOf = (a) => db.devices.find((d) => d.id === a.deviceId);
  const nameOf = (a) => deviceOf(a)?.name || a.hostname || "";
  const list = addrs.filter((a) => [a.ip, a.mac, a.hostname, a.label, a.notes, nameOf(a)].join(" ").toLowerCase().includes(q.trim().toLowerCase()));
  const free = net && nextFree(net, addrs);
  const siteName = (id) => db.sites.find((s) => s.id === id)?.name;
  const delNet = async () => {
    if (!confirm(`Netz „${net.name}“ und seine ${addrs.length} Adressen löschen? Das lässt sich nicht rückgängig machen.`)) return;
    await api.remove("networks", net.id); await api.refresh(); setSel(null);
  };
  return (
    <div className="fade">
      <SectionHead title="Netzwerk & IPs" sub="Wer hat welche Adresse, und welche ist noch frei?" icon={<Network size={22} color="var(--acc2)" />}
        action={canEdit && <div className="row" style={{ flexWrap: "wrap" }}>
          <button className="btn" onClick={() => setNetForm({})}><Plus size={15} />Netz</button>
          {net && me.role === "admin" && <button className="btn" onClick={() => setFritz(true)}><Router size={15} />Von FRITZ!Box einlesen</button>}
          {net && <button className="btn btn-acc" onClick={() => setAddrForm({ networkId: net.id })}><Plus size={15} />Adresse</button>}
        </div>} />
      {!net ? <div className="card"><Empty icon={Network} text="Noch kein Netz angelegt" hint="Lege für jede Wohnung ihr Netz an, z. B. 192.168.178.0/24. Danach kannst du die Geräte aus der FRITZ!Box einlesen." /></div> : <>
        <div className="row" style={{ flexWrap: "wrap", marginBottom: 14 }}>
          {db.networks.map((n) => <button key={n.id} aria-pressed={n.id === net.id} className={"btn" + (n.id === net.id ? " btn-acc" : "")} onClick={() => { setSel(n.id); setQ(""); }}>{n.name}</button>)}
        </div>
        <div className="card" style={{ padding: 18, marginBottom: 14 }}>
          <div className="row" style={{ justifyContent: "space-between", flexWrap: "wrap", marginBottom: 14 }}>
            <div className="legend" style={{ fontSize: 13 }}>
              <CopyText text={net.cidr} />
              {siteName(net.siteId) && <span>{siteName(net.siteId)}</span>}
              {net.vlan && <span>VLAN {net.vlan}</span>}
              <span>{addrs.filter((a) => a.ip).length} von {parseCidr(net.cidr)?.hosts} belegt</span>
              {free && <span>nächste freie: <CopyText text={free} /></span>}
            </div>
            {canEdit && <div className="row" style={{ gap: 2 }}>
              <button className="btn-ghost" aria-label="Netz bearbeiten" style={{ padding: 7, borderRadius: 8 }} onClick={() => setNetForm(net)}><Pencil size={15} /></button>
              <button className="btn-dng" aria-label="Netz löschen" style={{ padding: 7, borderRadius: 8 }} onClick={delNet}><Trash2 size={15} /></button>
            </div>}
          </div>
          <IpMap net={net} addrs={addrs} nameOf={nameOf} canEdit={canEdit} onPick={(ip, a) => setAddrForm(a || { networkId: net.id, ip })} />
          {net.notes && <div style={{ color: "var(--mut)", marginTop: 12, whiteSpace: "pre-wrap" }}>{net.notes}</div>}
        </div>
        <SearchBar q={q} setQ={setQ} placeholder="In diesem Netz suchen…" />
        <div className="card scroll" style={{ overflow: "auto" }}>
          {list.length === 0 ? <Empty icon={Network} text={q ? "Nichts gefunden" : "Noch keine Adressen"} hint={!q && canEdit ? "Klicke oben auf ein freies Feld oder lies die FRITZ!Box ein." : ""} /> : (
            <table>
              <thead><tr><th>IP</th><th>Gerät</th><th>MAC</th><th>Anschluss</th><th>Vergabe</th><th>Zuletzt gesehen</th>{canEdit && <th></th>}</tr></thead>
              <tbody>{list.map((a) => (
                <tr key={a.id}>
                  <td><CopyText text={a.ip} /></td>
                  <td>{deviceOf(a) ? <button className="link" onClick={() => go({ view: "device", id: a.deviceId })}>{nameOf(a)}</button> : <span style={{ color: "var(--mut)" }}>{a.hostname || "unbekannt"}</span>}{a.notes && <div style={{ fontSize: 11.5, color: "var(--mut)" }}>{a.notes}</div>}</td>
                  <td><CopyText text={a.mac} /></td>
                  <td>{a.label || "—"}</td>
                  <td><span className="chip">{SHORT[a.assign]}</span></td>
                  <td style={{ color: "var(--mut)" }}>{a.lastSeen ? new Date(a.lastSeen).toLocaleDateString("de-DE") : "—"}</td>
                  {canEdit && <td><RowActions onEdit={() => setAddrForm(a)} onDel={async () => { await api.remove("addresses", a.id); await api.refresh(); }} /></td>}
                </tr>))}</tbody>
            </table>)}
        </div>
      </>}
      {netForm && <NetForm db={db} api={api} initial={netForm} onClose={(saved) => { setNetForm(null); if (saved?.id) setSel(saved.id); }} />}
      {addrForm && <AddressForm db={db} api={api} initial={addrForm} onClose={() => setAddrForm(null)} />}
      {fritz && <FritzImport db={db} api={api} net={net} onClose={() => setFritz(false)} />}
    </div>
  );
}

function IpMap({ net, addrs, nameOf, canEdit, onPick }) {
  const range = parseCidr(net.cidr);
  if (!range || range.size > 256) return <div style={{ color: "var(--mut)", fontSize: 13 }}>Die Adresskarte gibt es für Netze bis /24. Bei größeren Netzen hilft die Liste unten.</div>;
  const byIp = new Map(addrs.filter((a) => a.ip).map((a) => [a.ip, a]));
  const cells = [];
  for (let n = range.start; n <= range.end; n++) {
    const ip = intToIp(n), a = byIp.get(ip), last = n % 256;
    const edge = n === range.start || n === range.end, gate = ipToInt(net.gateway) === n;
    const cls = gate ? "gate" : a ? (a.assign === "dhcp" ? "dhcp" : "static") : inDhcp(n, net) ? "pool" : "";
    const text = edge ? "nicht nutzbar" : [gate && "Gateway", a ? nameOf(a) || a.mac || "belegt" : gate ? "" : inDhcp(n, net) ? "frei, im DHCP-Bereich" : "frei"].filter(Boolean).join(": ");
    cells.push(<button key={n} className={"ipcell " + cls} disabled={edge || !canEdit} title={`${ip} – ${text}`} aria-label={`${ip} – ${text}`} onClick={() => onPick(ip, a)}>{last}</button>);
  }
  return <>
    <div className="ipmap">{cells}</div>
    <div className="legend" style={{ marginTop: 12 }}>
      <span><i style={{ background: "var(--acc)" }} />fest / reserviert</span>
      <span><i style={{ background: "var(--acc2)" }} />per DHCP belegt</span>
      <span><i style={{ background: "var(--tx)" }} />Gateway</span>
      <span><i className="ipcell pool" style={{ aspectRatio: "auto" }} />DHCP-Bereich, frei</span>
      <span><i style={{ background: "var(--bg3)" }} />frei</span>
    </div>
  </>;
}

function NetForm({ db, api, initial, onClose }) {
  const [f, setF] = useState({ id: uid(), name: "", cidr: "192.168.178.0/24", gateway: "192.168.178.1", dhcpFrom: "192.168.178.20", dhcpTo: "192.168.178.200", vlan: "", siteId: "", notes: "", ...Object.fromEntries(Object.entries(initial).map(([k, v]) => [k, v ?? ""])) });
  const set = (k, v) => setF((p) => ({ ...p, [k]: v }));
  const { save, err, busy } = useSaver(api, "networks", onClose);
  return (
    <Modal title={initial.id ? "Netz bearbeiten" : "Netz anlegen"} onClose={() => onClose()} wide>
      <div className="grid">
        <G2>
          <Field label="Name *"><input autoFocus value={f.name} onChange={(e) => set("name", e.target.value)} placeholder="z. B. Heimnetz Wohnung 1" /></Field>
          <Field label="Wohnung"><select value={f.siteId} onChange={(e) => set("siteId", e.target.value)}><option value="">—</option>{db.sites.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></Field>
          <Field label="Adressbereich *"><input className="mono" value={f.cidr} onChange={(e) => set("cidr", e.target.value)} /></Field>
          <Field label="Gateway (Router-IP)"><input className="mono" value={f.gateway} onChange={(e) => set("gateway", e.target.value)} /></Field>
          <Field label="DHCP von"><input className="mono" value={f.dhcpFrom} onChange={(e) => set("dhcpFrom", e.target.value)} /></Field>
          <Field label="DHCP bis"><input className="mono" value={f.dhcpTo} onChange={(e) => set("dhcpTo", e.target.value)} /></Field>
          <Field label="VLAN-ID (nur falls genutzt)"><input type="number" value={f.vlan} onChange={(e) => set("vlan", e.target.value)} /></Field>
        </G2>
        <Field label="Notizen"><textarea rows={2} value={f.notes} onChange={(e) => set("notes", e.target.value)} /></Field>
        <ErrorNote>{err}</ErrorNote>
        <FormButtons onClose={() => onClose()} onSave={() => save(f)} busy={busy} />
      </div>
    </Modal>
  );
}

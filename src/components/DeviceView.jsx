"use client";
import React, { useState } from "react";
import { ArrowLeft, Pencil, Plus, ExternalLink, Box } from "lucide-react";
import { ICONS, eur, SectionHead, CopyText, RowActions, ipSort, placeName } from "./ui";
import AddressForm, { ASSIGN } from "./AddressForm";
import { GuideForm } from "./GuidesView";

const SPECS = { cpu: "CPU", ram: "RAM", gpu: "Grafik", board: "Mainboard", os: "Betriebssystem" };
const Card = ({ title, action, children }) => <div className="card" style={{ padding: 18 }}><div className="row" style={{ justifyContent: "space-between", marginBottom: 10, minHeight: 32 }}><h3 style={{ fontSize: 15 }}>{title}</h3>{action}</div>{children}</div>;
const Row = ({ label, children }) => <div className="row" style={{ justifyContent: "space-between", padding: "7px 0", borderTop: "1px solid var(--bd)", alignItems: "flex-start" }}><span style={{ color: "var(--mut)" }}>{label}</span><span style={{ textAlign: "right", overflowWrap: "anywhere", minWidth: 0 }}>{children}</span></div>;

export default function DeviceView({ db, api, canEdit, go, device: d, owners, DeviceForm }) {
  const [edit, setEdit] = useState(false); const [addr, setAddr] = useState(null); const [guide, setGuide] = useState(false);
  const cat = db.categories.find((c) => c.id === d.categoryId); const Ico = ICONS[cat?.icon] || Box;
  const addrs = db.addresses.filter((a) => a.deviceId === d.id).sort(ipSort);
  const guides = db.guides.filter((g) => g.deviceIds.includes(d.id));
  const by = (key, id) => db.devices.filter((x) => x[key] === id);
  const Link = ({ x, extra }) => <button className="link" onClick={() => go({ view: "device", id: x.id })}>{x.name}{extra ? ` (${extra})` : ""}</button>;
  const Links = ({ list }) => list.map((x) => <div key={x.id}><Link x={x} extra={x.uplinkId === d.id ? x.uplinkPort : ""} /></div>);
  const host = db.devices.find((x) => x.id === d.hostId), uplink = db.devices.find((x) => x.id === d.uplinkId);
  const runs = by("hostId", d.id), down = by("uplinkId", d.id);
  const owner = owners.find((o) => o.id === d.owner)?.name;
  const date = (s) => (s ? new Date(s).toLocaleDateString("de-DE") : "");
  const facts = [["Standort", placeName(db, d.roomId)], ["Hersteller", d.brand], ["Seriennummer", d.serial && <CopyText text={d.serial} />], ["Besitzer", owner], ["Gekauft", [date(d.purchaseDate), d.retailer, d.price && eur(d.price)].filter(Boolean).join(" · ")], ["Garantie bis", date(d.warrantyUntil)],
    ...Object.entries(d.specs).map(([k, v]) => [SPECS[k] || k, v]), ...Object.entries(d.fields)].filter(([, v]) => v);
  const url = d.ip && (/^https?:\/\//i.test(d.ip) ? d.ip : "http://" + d.ip);
  return (
    <div className="fade">
      <button className="btn btn-ghost" style={{ padding: "6px 8px", marginBottom: 8 }} onClick={() => go({ view: "category", catId: d.categoryId })}><ArrowLeft size={15} />{cat?.name}</button>
      <SectionHead title={d.name} sub={cat?.name} icon={<Ico size={22} color={cat?.color} />} action={<div className="row">{url && <a className="btn" href={url} target="_blank" rel="noreferrer"><ExternalLink size={15} />Öffnen</a>}{canEdit && <button className="btn btn-acc" onClick={() => setEdit(true)}><Pencil size={15} />Bearbeiten</button>}</div>} />
      <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,340px),1fr))", alignItems: "start" }}>
        <Card title="Adressen" action={canEdit && db.networks.length > 0 && <button className="btn" style={{ padding: "5px 10px" }} onClick={() => setAddr({ deviceId: d.id })}><Plus size={14} />Adresse</button>}>
          {addrs.length === 0 && <span style={{ color: "var(--mut)" }}>{db.networks.length ? "Noch keine Adresse eingetragen." : "Lege zuerst unter „Netzwerk & IPs“ ein Netz an."}</span>}
          {addrs.map((a) => <div key={a.id} className="row" style={{ justifyContent: "space-between", padding: "8px 0", borderTop: "1px solid var(--bd)" }}>
            <div>{a.ip && <div><CopyText text={a.ip} /></div>}{a.mac && <div><CopyText text={a.mac} /></div>}<div style={{ fontSize: 12, color: "var(--mut)" }}>{[db.networks.find((n) => n.id === a.networkId)?.name, a.label, ASSIGN[a.assign]].filter(Boolean).join(" · ")}</div></div>
            {canEdit && <RowActions onEdit={() => setAddr(a)} onDel={async () => { await api.remove("addresses", a.id); await api.refresh(); }} />}
          </div>)}
        </Card>
        <Card title="Verknüpfungen">
          {!host && !uplink && !runs.length && !down.length && <span style={{ color: "var(--mut)" }}>Noch nichts verknüpft.</span>}
          {host && <Row label="Läuft auf"><Link x={host} /></Row>}
          {uplink && <Row label="Angeschlossen an"><Link x={uplink} extra={d.uplinkPort} /></Row>}
          {runs.length > 0 && <Row label="Darauf laufen"><Links list={runs} /></Row>}
          {down.length > 0 && <Row label="Daran hängen"><Links list={down} /></Row>}
        </Card>
        <Card title="Details">
          {facts.length === 0 && !d.notes && <span style={{ color: "var(--mut)" }}>Noch keine Details.</span>}
          {facts.map(([k, v]) => <Row key={k} label={k}>{v}</Row>)}
          {d.notes && <div style={{ whiteSpace: "pre-wrap", borderTop: "1px solid var(--bd)", paddingTop: 10, overflowWrap: "anywhere" }}>{d.notes}</div>}
        </Card>
        <Card title="Anleitungen" action={canEdit && <button className="btn" style={{ padding: "5px 10px" }} onClick={() => setGuide(true)}><Plus size={14} />Anleitung</button>}>
          {guides.length === 0 && <span style={{ color: "var(--mut)" }}>Noch keine Anleitung.</span>}
          {guides.map((g) => <div key={g.id} style={{ padding: "6px 0" }}><button className="link" onClick={() => go({ view: "guides", id: g.id })}>{g.title}</button></div>)}
        </Card>
      </div>
      {edit && <DeviceForm db={db} api={api} cat={cat} initial={d} owners={owners} onDone={() => setEdit(false)} onClose={() => setEdit(false)} />}
      {addr && <AddressForm db={db} api={api} initial={addr} onClose={() => setAddr(null)} />}
      {guide && <GuideForm db={db} api={api} initial={{ deviceIds: [d.id] }} onClose={() => setGuide(false)} onDone={() => setGuide(false)} />}
    </div>
  );
}

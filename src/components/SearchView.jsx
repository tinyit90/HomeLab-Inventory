"use client";
import React from "react";
import { Search } from "lucide-react";
import { SectionHead, Empty, CopyText, ipSort, placeName } from "./ui";

export default function SearchView({ db, q, go }) {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const hit = (...parts) => { const t = parts.flat().join(" ").toLowerCase(); return words.every((w) => t.includes(w)); };
  // MAC auch ohne Doppelpunkte finden
  const addrText = (a) => [a.ip, a.mac, a.mac?.replace(/:/g, ""), a.mac?.replace(/:/g, "-"), a.hostname, a.label, a.notes];
  const of = (d) => db.addresses.filter((a) => a.deviceId === d.id).sort(ipSort);
  const devices = db.devices.filter((d) => hit(d.name, d.brand, d.serial, d.notes, Object.values(d.fields), Object.values(d.specs), placeName(db, d.roomId), of(d).flatMap(addrText)));
  const loose = db.addresses.filter((a) => !a.deviceId && hit(addrText(a))).sort(ipSort);
  const guides = db.guides.filter((g) => hit(g.title, g.body));
  const licenses = db.licenses.filter((l) => hit(l.name, l.notes));
  const net = (a) => db.networks.find((n) => n.id === a.networkId);
  const total = devices.length + loose.length + guides.length + licenses.length;
  const Block = ({ title, n, children }) => n > 0 && <section style={{ marginBottom: 18 }}><h3 style={{ fontSize: 14, color: "var(--mut)", marginBottom: 8 }}>{title}</h3><div className="card scroll" style={{ overflow: "auto" }}><table><tbody>{children}</tbody></table></div></section>;
  return (
    <div>
      <SectionHead title="Suche" sub={`${total} Treffer`} icon={<Search size={22} />} />
      {total === 0 && <div className="card"><Empty icon={Search} text="Nichts gefunden" hint="Gesucht wird in Namen, IPs, MACs, Seriennummern, Notizen und Anleitungen." /></div>}
      <Block title="Geräte" n={devices.length}>{devices.map((d) => <tr key={d.id}><td><button className="link" onClick={() => go({ view: "device", id: d.id })}>{d.name}</button></td><td>{of(d).filter((a) => a.ip).map((a) => <div key={a.id}><CopyText text={a.ip} /></div>)}</td><td style={{ color: "var(--mut)" }}>{placeName(db, d.roomId)}</td></tr>)}</Block>
      <Block title="Adressen ohne Gerät" n={loose.length}>{loose.map((a) => <tr key={a.id}><td><CopyText text={a.ip || a.mac} /></td><td>{a.hostname}</td><td><button className="link" onClick={() => go({ view: "network", id: a.networkId })}>{net(a)?.name}</button></td></tr>)}</Block>
      <Block title="Anleitungen" n={guides.length}>{guides.map((g) => <tr key={g.id}><td><button className="link" onClick={() => go({ view: "guides", id: g.id })}>{g.title}</button></td></tr>)}</Block>
      <Block title="Lizenzen" n={licenses.length}>{licenses.map((l) => <tr key={l.id}><td><button className="link" onClick={() => go({ view: "licenses" })}>{l.name}</button></td></tr>)}</Block>
    </div>
  );
}

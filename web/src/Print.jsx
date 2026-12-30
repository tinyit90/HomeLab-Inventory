import React, { useState } from "react";
import { renderSVG } from "uqr";
import { Printer } from "lucide-react";
import { AREAS, STATUS, summary, TYPES, typesOf } from "../../shared/catalog.js";
import { byIp, day, eur, Field, Head, inUse, placeOf, useApp } from "./ui.jsx";
import { Md } from "./Software.jsx";

const KINDS = { inventar: "Inventarliste", versicherung: "Versicherungsliste", ip: "IP-Liste", etiketten: "Etiketten mit QR-Code", doku: "Anleitung" };
const ASSIGN = { static: "fest", reserved: "reserviert", dhcp: "DHCP" };
const Table = ({ head, rows }) => <table><thead><tr>{head.map((h) => <th key={h}>{h}</th>)}</tr></thead><tbody>{rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j}>{c}</td>)}</tr>)}</tbody></table>;

export function Print() {
  const { data } = useApp(), [kind, setKind] = useState("inventar"), [area, setArea] = useState(""), [skip, setSkip] = useState(0), [off, setOff] = useState([]), [doc, setDoc] = useState(data.docs[0]?.id || "");
  const areas = Object.keys(AREAS).filter((a) => !area || a === area), of = (a) => data.items.filter((i) => typesOf(a).includes(i.type) && inUse(i));
  const labelItems = areas.filter((a) => a !== "software").flatMap(of), picked = labelItems.filter((i) => !off.includes(i.id)), insured = areas.filter((a) => a !== "software").flatMap(of), d = data.docs.find((x) => x.id === doc);
  const receipt = (i) => data.files.some((f) => f.item_id === i.id && f.kind === "rechnung"), today = new Date().toLocaleDateString("de-DE");
  const local = ["localhost", "127.0.0.1"].includes(location.hostname);
  return <>
    <style>{`@page { size: A4; margin: ${kind === "etiketten" ? 0 : "14mm"}; }`}</style>
    <div className="noprint stack"><Head title="Drucken" sub="Im Druckfenster kannst du auch „Als PDF speichern“ wählen."><button className="btn main" onClick={() => print()}><Printer size={18} />Drucken</button></Head>
      <div className="card pad stack"><div className="cols"><Field label="Was?"><select value={kind} onChange={(e) => setKind(e.target.value)}>{Object.entries(KINDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
        {!["ip", "doku"].includes(kind) && <Field label="Bereich"><select value={area} onChange={(e) => setArea(e.target.value)}><option value="">Alles</option>{Object.entries(AREAS).filter(([k]) => k !== "software" || kind === "inventar").map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>}
        {kind === "doku" && <Field label="Welche?"><select value={doc} onChange={(e) => setDoc(e.target.value)}>{data.docs.map((x) => <option key={x.id} value={x.id}>{x.title}</option>)}</select></Field>}
        {kind === "etiketten" && <Field label="Schon benutzte Etiketten auf dem Bogen"><input type="number" min={0} max={23} value={skip} onChange={(e) => setSkip(Math.min(23, Math.max(0, Number(e.target.value) || 0)))} /></Field>}</div>
        {kind === "etiketten" && <><p className="small mute">Passt auf A4-Bögen mit 24 Etiketten (70 × 37 mm). Stell im Druckfenster die Skalierung auf 100 %. Der QR-Code öffnet den Eintrag am Handy, solange es im Heimnetz ist.</p>{local && <div className="note blue">Öffne HausLab über die IP des Servers statt über localhost, sonst funktionieren die QR-Codes am Handy nicht.</div>}
          <div className="row wrap" style={{ gap: 6 }}><button className="btn sm bare" onClick={() => setOff([])}>Alle</button><button className="btn sm bare" onClick={() => setOff(labelItems.map((i) => i.id))}>Keine</button>{labelItems.map((i) => <button key={i.id} className="tab" aria-pressed={!off.includes(i.id)} onClick={() => setOff(off.includes(i.id) ? off.filter((x) => x !== i.id) : [...off, i.id])}>{i.name}</button>)}</div></>}</div></div>
    <div className={"paper" + (kind === "etiketten" ? " labels" : "")}>
      {kind === "etiketten" ? <>{Array.from({ length: skip }, (_, i) => <div key={i} className="label" />)}{picked.map((i) => <div key={i.id} className="label"><div className="qr" dangerouslySetInnerHTML={{ __html: renderSVG(`${location.origin}/#/eintrag/${i.id}`, { border: 0 }) }} /><div><b>{i.name}</b><span>{[i.brand, i.model].filter(Boolean).join(" ") || TYPES[i.type].label}</span>{data.addresses.filter((a) => a.item_id === i.id && a.ip).slice(0, 1).map((a) => <span key={a.id} className="mono">{a.ip}</span>)}<span>{placeOf(data, i.room_id)}</span></div></div>)}</>
        : <><h1>{kind === "doku" ? d?.title || "Noch keine Anleitung" : KINDS[kind]}</h1><p className="mute">Stand: {today}</p>
          {kind === "inventar" && areas.map((a) => of(a).length > 0 && <section key={a}><h2>{AREAS[a]}</h2><Table head={["Name", "Art", "Marke / Modell", "Angaben", "Ort", "Status"]} rows={of(a).map((i) => [i.name, TYPES[i.type].label, [i.brand, i.model].filter(Boolean).join(" "), summary(i), placeOf(data, i.room_id), STATUS[i.status]])} /></section>)}
          {kind === "versicherung" && <><Table head={["Gegenstand", "Marke / Modell", "Seriennummer", "Gekauft", "Beleg", "Kaufpreis"]} rows={insured.map((i) => [i.name, [i.brand, i.model].filter(Boolean).join(" "), i.serial, i.bought_at ? day(i.bought_at) : i.year ? `ca. ${i.year}` : "", receipt(i) ? "ja" : "nein", i.price != null ? eur(i.price) : "unbekannt"])} /><p className="total">Summe der bekannten Kaufpreise: <b>{eur(insured.reduce((n, i) => n + (i.price || 0), 0))}</b></p></>}
          {kind === "ip" && data.networks.map((n) => <section key={n.id}><h2>{n.name} ({n.cidr})</h2><Table head={["IP", "Gerät", "MAC", "Anschluss", "Vergabe"]} rows={data.addresses.filter((a) => a.network_id === n.id).sort(byIp).map((a) => [a.ip, data.items.find((i) => i.id === a.item_id)?.name || a.hostname, a.mac, a.label, ASSIGN[a.assign]])} /></section>)}
          {kind === "doku" && d && <Md>{d.body}</Md>}</>}
    </div></>;
}

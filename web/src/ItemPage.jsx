import React, { useEffect, useState } from "react";
import { ArrowLeft, ExternalLink, HandHelping, Pencil, Plus, ShoppingCart, Tag, Trash2 } from "lucide-react";
import { AREAS, CONDITIONS, PLANS, TYPES } from "../../shared/catalog.js";
import { aboDates, monthlyCost } from "../../shared/abo.js";
import { api, Brand, byIp, CopyText, day, Empty, Err, eur, go, Head, Left, onlineOf, Dot, placeOf, Status, useAction, useApp, webUrl } from "./ui.jsx";
import { ItemForm } from "./ItemForm.jsx";
import { Files } from "./Files.jsx";
import { Build } from "./Build.jsx";
import { yearlyKwh } from "../../shared/power.js";
import { ItemTasks, KWH, LendDialog, SellDialog } from "./Extra.jsx";
import { AddressForm } from "./Network.jsx";
import { DocForm } from "./Software.jsx";

const ASSIGN = { static: "fest", reserved: "reserviert", dhcp: "DHCP" };
const Ref = ({ i, extra }) => <div><button className="link" onClick={() => go(`/eintrag/${i.id}`)}>{i.name}</button>{extra && <span className="mute"> ({extra})</span>}</div>;

export function ItemPage({ id }) {
  const { data, say, online } = useApp(), { run, err } = useAction(), item = data.items.find((i) => i.id === id);
  const [edit, setEdit] = useState(false), [addr, setAddr] = useState(null), [doc, setDoc] = useState(false), [lend, setLend] = useState(false), [sell, setSell] = useState(false), [log, setLog] = useState([]);
  useEffect(() => { let on = true; api("GET", `/items/${id}/history`).then((l) => on && setLog(l)).catch(() => {}); return () => { on = false; }; }, [id, data]);
  if (!item) return <Empty title="Diesen Eintrag gibt es nicht mehr" />;
  const def = TYPES[item.type], find = (x) => data.items.find((i) => i.id === x);
  const del = async () => {
    const wishes = data.items.filter((i) => i.parent_id === id && i.status === "wunsch").length, files = data.files.filter((f) => f.item_id === id).length;
    const extra = [files && `${files} Datei(en)`, wishes && `${wishes} Wunschteil(e)`].filter(Boolean).join(" und ");
    if (!confirm(`„${item.name}“${extra ? ` mit ${extra}` : ""} endgültig löschen?${def.build ? " Eingebaute Teile wandern ins Lager." : ""}`)) return;
    if (await run(() => api("DELETE", `/items/${id}`))) { say("Gelöscht"); go("/" + def.area); }
  };
  const addrs = data.addresses.filter((a) => a.item_id === id).sort(byIp), docs = data.docs.filter((d) => d.item_ids.includes(id));
  const software = data.items.filter((i) => i.device_ids?.includes(id)), inside = data.items.filter((i) => i.parent_id === id && !(def.build && TYPES[i.type].part)), down = data.items.filter((i) => i.uplink_id === id);
  const network = def.area !== "software" && !def.stock && !def.part;
  const abo = item.type === "software" ? aboDates(item) : null, month = monthlyCost(item);
  const facts = [
    ["Marke / Modell", (item.brand || item.model) && <span className="row wrap" style={{ gap: 6 }}><Brand name={item.brand} />{item.model}</span>], ...def.fields.map((x) => { const v = abo?.[x.key] || item.specs[x.key]; if (v == null || v === "" || (Array.isArray(v) && !v.length)) return [x.label, null]; return [x.label, ["expires", "cancel_by"].includes(x.key) && item.type === "software" ? <>{day(v)} <Left date={v} /></> : x.type === "date" ? day(v) : x.copy ? <CopyText text={v} /> : x.type === "number" ? `${v.toLocaleString("de-DE", { useGrouping: false })} ${x.unit || ""}` : [v].flat().join(", ")]; }),
    ["Seriennummer", item.serial && <CopyText text={item.serial} />], ["Gekauft", [day(item.bought_at), item.shop].filter(Boolean).join(", ")], ["Preis", item.price != null && eur(item.price)], ["Kosten pro Monat", month != null && item.specs.interval !== "monatlich" && eur(month)], ["Garantie", item.warranty_until && <>{day(item.warranty_until)} <Left date={item.warranty_until} /></>], ["Baujahr", item.year && `ca. ${item.year}`], ["Zustand", CONDITIONS[item.condition]], ["Was damit passiert", PLANS[item.plan]], ["Strom im Jahr", yearlyKwh(item) != null && `${eur(yearlyKwh(item) * (data.kwh_price ?? KWH))}, ${Math.round(yearlyKwh(item))} kWh`], ["Raum", placeOf(data, item.room_id)],
  ].filter(([, v]) => v);
  const parent = find(item.parent_id), uplink = find(item.uplink_id), deviceList = (item.device_ids || []).map(find).filter(Boolean);
  const links = [[def.part ? "Steckt in" : item.type === "vm" ? "Läuft auf" : def.stock ? "Passt zu" : "Gehört zu", parent && <Ref i={parent} />], ["Angeschlossen an", uplink && <Ref i={uplink} extra={item.uplink_port} />], [item.type === "server" ? "Darauf laufen" : "Dazu gehört", inside.length > 0 && inside.map((i) => <Ref key={i.id} i={i} />)], ["Daran hängen", down.length > 0 && down.map((i) => <Ref key={i.id} i={i} extra={i.uplink_port} />)], ["Installiert auf", deviceList.length > 0 && deviceList.map((i) => <Ref key={i.id} i={i} />)], ["Programme", software.length > 0 && software.map((i) => <Ref key={i.id} i={i} />)]].filter(([, v]) => v);
  return <>
    <div><button className="btn bare sm" onClick={() => go("/" + def.area)}><ArrowLeft size={17} />{AREAS[def.area]}</button></div>
    <Head title={item.name} sub={<span className="row wrap">{def.label}<Status s={item.status} />{!!item.legacy && <span className="chip">Alte Hardware</span>}<Dot on={onlineOf(data, online, id)} text /></span>}>
      {item.url && <a className="btn" href={webUrl(item.url)} target="_blank" rel="noreferrer"><ExternalLink size={17} />Öffnen</a>}
      {item.status === "wunsch" && <button className="btn main" onClick={() => run(() => api("PATCH", `/items/${id}`, { status: "lager", ...(item.bought_at ? {} : { bought_at: new Date().toLocaleDateString("sv-SE") }) })).then((r) => r && say("Liegt jetzt im Lager"))}><ShoppingCart size={17} />Ist gekauft</button>}
      {def.area !== "software" && item.type !== "vm" && !["wunsch", "geplant", "verkauft"].includes(item.status) && <>{!item.lent_to && <button className="btn" onClick={() => setLend(true)}><HandHelping size={17} />Verleihen</button>}<button className="btn" onClick={() => setSell(true)}><Tag size={17} />Verkaufen</button></>}
      <button className="btn" onClick={() => setEdit(true)}><Pencil size={17} />Bearbeiten</button><button className="ico" aria-label="Löschen" onClick={del}><Trash2 size={19} /></button>
    </Head>
    <Err>{err}</Err>
    {item.lent_to && <div className="note blue row wrap between"><span className="any">Verliehen an {item.lent_to} seit {day(item.lent_at)}{item.lent_until && `, zurück bis ${day(item.lent_until)}`}</span><button className="btn sm" onClick={() => run(() => api("PATCH", `/items/${id}`, { lent_to: "" })).then((r) => r && say("Wieder da"))}>Ist zurück</button></div>}
    {def.build && <Build pc={item} />}
    <div className="two">
      <div className="stack">
        <section className="card pad stack"><h2>Angaben</h2>{facts.length ? <dl className="facts">{facts.map(([k, v]) => <React.Fragment key={k}><dt>{k}</dt><dd>{v}</dd></React.Fragment>)}</dl> : <p className="mute">Noch keine Angaben. Trage sie über „Bearbeiten“ nach.</p>}{item.notes && <p style={{ whiteSpace: "pre-wrap" }} className="any">{item.notes}</p>}</section>
        {links.length > 0 && <section className="card pad stack"><h2>Verknüpft</h2><dl className="facts">{links.map(([k, v]) => <React.Fragment key={k}><dt>{k}</dt><dd>{v}</dd></React.Fragment>)}</dl></section>}
        {network && (data.networks.length > 0 || addrs.length > 0) && <section className="card pad stack"><div className="row between"><h2>IP & MAC</h2><button className="btn sm" onClick={() => setAddr({ item_id: id })}><Plus size={16} />Adresse</button></div>
          {addrs.length === 0 && <p className="mute">Noch keine Adresse.</p>}{addrs.map((a) => <div key={a.id} className="row between"><div>{a.ip && <div><CopyText text={a.ip} /></div>}{a.mac && <div><CopyText text={a.mac} /></div>}<div className="small mute">{[data.networks.find((n) => n.id === a.network_id)?.name, a.label, ASSIGN[a.assign]].filter(Boolean).join(", ")}</div></div><button className="ico" aria-label="Adresse bearbeiten" onClick={() => setAddr(a)}><Pencil size={17} /></button></div>)}</section>}
      </div>
      <div className="stack">
        <Files item={id} start={item.legacy ? "foto" : undefined} />
        <section className="card pad stack"><div className="row between"><h2>Dokumentation</h2><button className="btn sm" onClick={() => setDoc(true)}><Plus size={16} />Anleitung</button></div>{docs.length === 0 && <p className="mute">Noch keine Anleitung.</p>}{docs.map((d) => <div key={d.id}><button className="link" onClick={() => go(`/dokument/${d.id}`)}>{d.title}</button></div>)}</section>
        {def.area !== "software" && !def.stock && !def.part && item.status !== "geplant" && <ItemTasks item={item} />}
        {log.length > 0 && <section className="card pad stack"><h2>Verlauf</h2><dl className="facts">{log.slice(0, 20).map((h, i) => <React.Fragment key={i}><dt>{new Date(h.at).toLocaleDateString("de-DE")}</dt><dd>{h.text}</dd></React.Fragment>)}</dl></section>}
      </div>
    </div>
    {lend && <LendDialog item={item} onClose={() => setLend(false)} />}{sell && <SellDialog item={item} onClose={() => setSell(false)} />}
    {edit && <ItemForm initial={item} onClose={() => setEdit(false)} />}{addr && <AddressForm initial={addr} onClose={() => setAddr(null)} />}{doc && <DocForm initial={{ item_ids: [id] }} onClose={() => setDoc(false)} />}
  </>;
}

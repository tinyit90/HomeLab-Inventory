import React, { useState } from "react";
import { Hammer, Plus, Trash2 } from "lucide-react";
import { AREAS, CONDITIONS, PLANS, SLOTS, STATUS, summary, TYPES, typesOf } from "../../shared/catalog.js";
import { monthlyCost } from "../../shared/abo.js";
import { dueList } from "../../shared/due.js";
import { Compare } from "./Compare.jsx";
import { Diary } from "./Diary.jsx";
import { LentPage, PowerPage, TaskDialog, TaskList } from "./Extra.jsx";
import { checkBuild } from "../../shared/compat.js";
import { api, day, daysLeft, Dialog, Empty, Err, eur, Field, go, Head, inUse, ItemRow, Left, placeOf, SaveButtons, Status, TypeIcon, useAction, useApp } from "./ui.jsx";
import { ItemForm } from "./ItemForm.jsx";

const words = (q) => q.toLowerCase().split(/\s+/).filter(Boolean);
export const matches = (data, i, q) => { const t = [i.name, i.brand, i.model, i.serial, i.notes, i.shop, i.lent_to, TYPES[i.type].label, i.legacy ? "alte hardware" : "", i.year, CONDITIONS[i.condition], PLANS[i.plan], placeOf(data, i.room_id), ...Object.values(i.specs).flat(), ...data.addresses.filter((a) => a.item_id === i.id).flatMap((a) => [a.ip, a.mac, a.mac?.replace(/:/g, ""), a.hostname])].join(" ").toLowerCase(); return words(q).every((w) => t.includes(w)); };

export function ItemList({ types, items, empty }) {
  const { data } = useApp(), [type, setType] = useState(""), [status, setStatus] = useState("da");
  const all = items || data.items.filter((i) => types.includes(i.type)), have = types.filter((t) => all.some((i) => i.type === t));
  const cur = have.includes(type) ? type : "", list = all.filter((i) => (!cur || i.type === cur) && (status === "alle" || (status === "da" ? i.status !== "verkauft" : i.status === status)));
  if (!all.length) return empty;
  const host = (i) => data.items.find((x) => x.id === i.parent_id)?.name;
  return <div className="stack">
    <div className="row wrap between"><div className="tabs" style={{ minWidth: 0 }}>{have.length > 1 && [["", "Alle"], ...have.map((t) => [t, TYPES[t].plural])].map(([t, l]) => <button key={t} className="tab" aria-pressed={cur === t} onClick={() => setType(t)}>{l}</button>)}</div>
      <select aria-label="Status" style={{ width: "auto" }} value={status} onChange={(e) => setStatus(e.target.value)}><option value="da">Alles, was da ist</option>{Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}<option value="alle">Wirklich alles</option></select></div>
    {list.length ? <div className="card list">{list.map((i) => <ItemRow key={i.id} item={i} sub={[i.legacy && i.year && `ca. ${i.year}`, i.legacy && CONDITIONS[i.condition], i.legacy && PLANS[i.plan], summary(i), host(i) && `${TYPES[i.type].stock ? "für" : "in"} ${host(i)}`, placeOf(data, i.room_id)].filter(Boolean).join(" · ") || TYPES[i.type].label} right={i.status !== "aktiv" ? <Status s={i.status} /> : i.type === "filament" && i.specs.left != null ? <span className={"chip " + (i.specs.left < 150 ? "red" : "")}>{i.specs.left} g</span> : i.warranty_until && daysLeft(i.warranty_until) >= 0 && daysLeft(i.warranty_until) < 90 ? <Left date={i.warranty_until} /> : null} />)}</div> : <Empty title="Hier ist gerade nichts">Ändere den Filter oben rechts.</Empty>}
  </div>;
}

export function AreaPage({ area, sub, emptyText, tabs }) {
  const [add, setAdd] = useState(false), types = typesOf(area), btn = <button className="btn main" onClick={() => setAdd(true)}><Plus size={18} />Eintragen</button>;
  return <><Head title={AREAS[area]} sub={sub}>{btn}</Head>{tabs}<ItemList types={types} empty={<Empty title="Noch nichts eingetragen">{emptyText}</Empty>} />{add && <ItemForm initial={{}} types={types} onClose={() => setAdd(false)} onSaved={(i) => go(`/eintrag/${i.id}`)} />}</>;
}

const PRINT = { drucker: ["Drucker", ["drucker3d"]], filament: ["Filament", ["filament"]], wechsel: ["Wechselwerkzeuge", ["duese", "platte", "modul"]], werkzeug: ["Werkzeuge", ["werkzeug3d"]], zubehoer: ["Zubehör", ["zubehoer3d"]] };
const printTypes = (tab) => [...PRINT[tab][1], ...(tab === "zubehoer" ? typesOf("druck3d").filter((t) => TYPES[t].custom) : [])];
const PRINT_EMPTY = { drucker: "Trage zuerst deinen Drucker ein. Dann kannst du Düsen, Platten und Module ihm zuordnen.", filament: "Material, Farbe und Restmenge. Unter 150 g erinnert dich die Übersicht.", wechsel: "Alles, was du am Drucker wechselst: Düsen, Druckplatten und Module wie ein Schneid- oder Lasermodul.", werkzeug: "Spachtel, Seitenschneider, Messschieber und was sonst griffbereit liegt.", zubehoer: "Trockner, Klebestift, Schmierfett und anderes Zubehör." };
export function Printing({ tab }) {
  const { data } = useApp(), wish = tab === "wuensche", cur = PRINT[tab] ? tab : "drucker", [add, setAdd] = useState(false), all = data.items.filter((i) => typesOf("druck3d").includes(i.type));
  const wishes = all.filter((i) => i.status === "wunsch"), types = wish ? typesOf("druck3d") : printTypes(cur), list = wish ? wishes : all.filter((i) => types.includes(i.type) && i.status !== "wunsch"), count = (t) => all.filter((i) => t.includes(i.type) && !["wunsch", "verkauft"].includes(i.status)).length;
  const special = ["tagebuch", "wartung"].includes(tab), tabs = <div className="tabs">{Object.entries(PRINT).map(([k, [l]]) => <button key={k} className="tab" aria-pressed={!wish && !special && cur === k} onClick={() => go(`/druck3d/${k}`)}>{l} ({count(printTypes(k))})</button>)}<button className="tab" aria-pressed={wish} onClick={() => go("/druck3d/wuensche")}>Wunschliste ({wishes.length})</button><button className="tab" aria-pressed={tab === "tagebuch"} onClick={() => go("/druck3d/tagebuch")}>Tagebuch</button><button className="tab" aria-pressed={tab === "wartung"} onClick={() => go("/druck3d/wartung")}>Wartung</button></div>;
  if (tab === "tagebuch") return <Diary tabs={tabs} />;
  if (tab === "wartung") { const tasks = data.tasks.filter((t) => data.items.find((i) => i.id === t.item_id)?.type === "drucker3d"); return <><Head title="Wartung" sub="Damit der Drucker lange hält"><button className="btn main" onClick={() => setAdd(true)}><Plus size={18} />Aufgabe</button></Head>{tabs}{tasks.length ? <div className="card pad stack"><TaskList tasks={tasks} showItem /></div> : <Empty title="Noch keine Wartung geplant">Zum Beispiel Achsen schmieren alle 90 Tage oder alle 200 Druckstunden. Die Stunden zählt HausLab aus deinem Tagebuch.</Empty>}{add && <TaskDialog initial={{}} onClose={() => setAdd(false)} />}</>; }
  return <><Head title="3D-Druck" sub={wish && wishes.length ? `Alles zusammen: ${eur(wishes.reduce((n, i) => n + (i.price || 0), 0))}` : "Drucker, Filament, Wechselwerkzeuge und Zubehör"}><button className="btn main" onClick={() => setAdd(true)}><Plus size={18} />{wish ? "Wunsch eintragen" : "Eintragen"}</button></Head>
    {tabs}
    <ItemList key={wish ? "w" : cur} types={types} items={list} empty={<Empty title={wish ? "Deine Wunschliste ist leer" : "Noch nichts eingetragen"}>{wish ? "Was hättest du gern? Mit Preis und Link siehst du gleich, was alles zusammen kostet." : PRINT_EMPTY[cur]}</Empty>} />
    {add && <ItemForm initial={{ ...(types.length === 1 ? { type: types[0] } : {}), ...(wish ? { status: "wunsch" } : {}) }} types={types} onClose={() => setAdd(false)} onSaved={(i) => go(`/eintrag/${i.id}`)} />}</>;
}

// Lager mit zweitem Reiter: alte Hardware aus allen Bereichen, sortierbar danach, was damit passieren soll
export function Stock({ tab }) {
  const { data } = useApp(), old = tab === "alt", [add, setAdd] = useState(false), [plan, setPlan] = useState("");
  const all = data.items.filter((i) => i.legacy), here = all.filter((i) => i.status !== "verkauft"), list = all.filter((i) => !plan || (plan === "offen" ? !i.plan : i.plan === plan));
  const tabs = <div className="tabs"><button className="tab" aria-pressed={!old && tab !== "verliehen"} onClick={() => go("/lager")}>Kabel & Ersatzteile</button><button className="tab" aria-pressed={old} onClick={() => go("/lager/alt")}>Alte Hardware ({here.length})</button><button className="tab" aria-pressed={tab === "verliehen"} onClick={() => go("/lager/verliehen")}>Verliehen ({data.items.filter((i) => i.lent_to).length})</button></div>;
  if (tab === "verliehen") return <LentPage tabs={tabs} />;
  if (!old) return <AreaPage area="lager" sub="Kabel, Ersatzteile und alte Hardware" emptyText="Was liegt in deinen Schubladen? Einzelne PC-Teile gehören in die PC-Werkstatt, altes Zeug in „Alte Hardware“." tabs={tabs} />;
  const types = Object.keys(TYPES).filter((t) => !["software", "vm", "filament"].includes(t));
  return <><Head title="Alte Hardware" sub="Ohne Rechnung und Garantie, aber noch da"><button className="btn main" onClick={() => setAdd(true)}><Plus size={18} />Eintragen</button></Head>{tabs}
    {all.length > 0 && <select aria-label="Was soll damit passieren?" style={{ width: "auto", justifySelf: "start" }} value={plan} onChange={(e) => setPlan(e.target.value)}><option value="">Alle Pläne</option><option value="offen">Noch offen</option>{Object.entries(PLANS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>}
    <ItemList types={types} items={list} empty={all.length ? <Empty title="Dafür ist nichts eingetragen">Wähle oben einen anderen Plan.</Empty> : <Empty title="Noch keine alte Hardware">Trage ein, was im Keller oder in der Kiste liegt. Name und Art reichen, alles andere ist freiwillig.</Empty>} />
    {add && <ItemForm initial={{ legacy: 1, status: "lager" }} types={types} onClose={() => setAdd(false)} onSaved={(i) => go(`/eintrag/${i.id}`)} />}</>;
}

function PlanDialog({ onClose, template = "" }) {
  const { data } = useApp(), { run, err, busy } = useAction(), [name, setName] = useState(""), [tpl, setTpl] = useState(template);
  return <Dialog title="Neuen PC planen" onClose={onClose} onSubmit={async () => { const r = await run(() => api("POST", "/pcs", { name, template: tpl || null })); if (r) go(`/eintrag/${r.id}`); }} footer={<SaveButtons onClose={onClose} busy={busy} label="Planung starten" />}>
    <Field label="Name *"><input autoFocus required value={name} onChange={(e) => setName(e.target.value)} placeholder="z. B. Gaming-PC 2027" /></Field>
    <Field label="Vorlage" hint={data.templates.length ? "" : "Eigene Vorlagen speicherst du bei einem fertigen PC."}><select value={tpl} onChange={(e) => setTpl(e.target.value)}><option value="">Leer beginnen</option>{data.templates.map((t) => <option key={t.id} value={t.id}>{t.name} ({t.parts.length} Teile)</option>)}</select></Field><Err>{err}</Err></Dialog>;
}

export function Workshop() {
  const { data } = useApp(), { run, err } = useAction(), [tab, setTab] = useState("pcs"), [plan, setPlan] = useState(null), [add, setAdd] = useState(null);
  const pcs = data.items.filter((i) => i.type === "pc" && i.status !== "verkauft"), partTypes = typesOf("werkstatt").filter((t) => TYPES[t].part);
  const needed = SLOTS.filter((s) => s.need).length;
  return <><Head title="PC-Werkstatt" sub="Selbstgebaute PCs, Einzelteile und Vorlagen"><button className="btn" onClick={() => setAdd(tab === "teile" ? partTypes : ["pc"])}><Plus size={18} />{tab === "teile" ? "Teil eintragen" : "Vorhandener PC"}</button><button className="btn main" onClick={() => setPlan("")}><Hammer size={18} />Neuen PC planen</button></Head>
    <div className="tabs">{[["pcs", `PCs (${pcs.length})`], ["teile", `Einzelteile (${data.items.filter((i) => partTypes.includes(i.type) && i.status !== "verkauft").length})`], ["vorlagen", `Vorlagen (${data.templates.length})`], ["vergleich", "Vergleichen"]].map(([k, l]) => <button key={k} className="tab" aria-pressed={tab === k} onClick={() => setTab(k)}>{l}</button>)}</div>
    <Err>{err}</Err>
    {tab === "pcs" && (pcs.length ? <div className="cols" style={{ gridTemplateColumns: "repeat(auto-fill,minmax(min(100%,310px),1fr))" }}>{pcs.map((pc) => { const parts = data.items.filter((i) => i.parent_id === pc.id && TYPES[i.type].part), { results, missing } = checkBuild(parts), bad = results.filter((r) => r.level === "error").length, one = (t) => parts.find((p) => p.type === t)?.name;
      return <button key={pc.id} className="card pad stack" style={{ alignContent: "start" }} onClick={() => go(`/eintrag/${pc.id}`)}><div className="row between"><span className="strong any" style={{ fontSize: 17 }}>{pc.name}</span><Status s={pc.status} /></div>
        <div className="row" style={{ gap: 6 }}>{SLOTS.map((s) => { const on = parts.some((p) => p.type === s.type); return <span key={s.type} title={TYPES[s.type].label} style={{ color: on ? "var(--acc)" : "var(--line)" }}><TypeIcon type={s.type} size={19} /></span>; })}</div>
        <div className="mute small any">{[one("cpu"), one("gpu"), one("ram")].filter(Boolean).join(" · ") || "Noch keine Teile"}</div>
        <div className="row between wrap"><b>{eur(parts.reduce((n, p) => n + (p.price || 0), 0))}</b>{bad ? <span className="chip red">{bad} {bad === 1 ? "Teil passt" : "Dinge passen"} nicht</span> : missing.length ? <span className="chip">{needed - missing.length} von {needed} Pflichtteilen</span> : <span className="chip green">Vollständig</span>}</div></button>; })}</div>
      : <Empty title="Dein erster PC" action={<button className="btn main" onClick={() => setPlan("")}><Hammer size={18} />Neuen PC planen</button>}>Plane einen neuen PC oder trage einen vorhandenen ein. HausLab prüft, ob die Teile zusammenpassen, und rechnet die Kosten aus.</Empty>)}
    {tab === "teile" && <ItemList types={partTypes} empty={<Empty title="Noch keine Einzelteile">Trage ein, was in der Schublade liegt: alte Grafikkarten, RAM, Festplatten. Beim nächsten PC kannst du sie direkt einplanen.</Empty>} />}
    {tab === "vergleich" && <Compare />}
    {tab === "vorlagen" && (data.templates.length ? <div className="card list">{data.templates.map((t) => <div key={t.id}><span className="tile"><Hammer size={19} /></span><div className="grow"><div className="strong any">{t.name}</div><div className="small mute any">{t.parts.map((p) => p.name).join(" · ")}</div></div><button className="btn sm" onClick={() => setPlan(t.id)}>Verwenden</button><button className="ico" aria-label={`Vorlage ${t.name} löschen`} onClick={() => confirm(`Vorlage „${t.name}“ löschen?`) && run(() => api("DELETE", `/templates/${t.id}`))}><Trash2 size={18} /></button></div>)}</div> : <Empty title="Noch keine Vorlagen">Öffne einen PC mit Teilen und klicke auf „Als Vorlage speichern“. Damit planst du den nächsten in einem Schritt.</Empty>)}
    {plan !== null && <PlanDialog template={plan} onClose={() => setPlan(null)} />}{add && <ItemForm initial={add.length === 1 ? { type: add[0] } : { status: "lager" }} types={add} onClose={() => setAdd(null)} onSaved={(i) => go(`/eintrag/${i.id}`)} />}</>;
}

export function Start() {
  const { data } = useApp(), [add, setAdd] = useState(false), [plan, setPlan] = useState(false), items = data.items;
  const soon = dueList(data);
  const low = items.filter((i) => i.type === "filament" && inUse(i) && i.specs.left != null && i.specs.left < 150), planned = items.filter((i) => TYPES[i.type].build && i.status === "geplant"), recent = [...items].sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 6);
  const monthly = items.reduce((n, i) => n + (monthlyCost(i) || 0), 0);
  const value = items.filter((i) => inUse(i) && i.type !== "software").reduce((n, i) => n + (i.price || 0), 0);
  return <><Head title="Übersicht" sub={items.length ? `${items.filter(inUse).length} Einträge im Haus, Kaufwert zusammen ${eur(value)}${monthly ? `, Abos ${eur(monthly)} im Monat` : ""}` : "Willkommen in HausLab"}><button className="btn" onClick={() => setPlan(true)}><Hammer size={18} />PC planen</button><button className="btn main" onClick={() => setAdd(true)}><Plus size={18} />Eintragen</button></Head>
    {!items.length && <Empty title="So fängst du an" action={<button className="btn main" onClick={() => setPlan(true)}><Hammer size={18} />PC planen</button>}>Am besten mit deinem Haupt-PC und seinen Teilen. Rechnungen kannst du einfach mit dem Handy fotografieren und anhängen.</Empty>}
    {items.length > 0 && <div className="two"><div className="stack">
      <section className="stack" style={{ gap: 9 }}><h2>Steht bald an</h2>{soon.length ? <div className="card list">{soon.slice(0, 10).map((d) => <ItemRow key={d.id} item={d.item} sub={d.text} right={d.kind === "wartung" ? <span className={"chip " + (d.left <= 0 ? "red" : "amber")}>{d.left <= 0 ? "fällig" : `in ${d.left} ${d.left === 1 ? "Tag" : "Tagen"}`}</span> : d.kind === "verliehen" && d.left < 0 ? <span className="chip red">überfällig</span> : <Left date={d.date} />} />)}</div> : <div className="card pad mute">In nächster Zeit steht nichts an.</div>}</section>
      {low.length > 0 && <section className="stack" style={{ gap: 9 }}><h2>Filament fast leer</h2><div className="card list">{low.map((i) => <ItemRow key={i.id} item={i} sub={summary(i)} right={<span className="chip red">{i.specs.left} g</span>} />)}</div></section>}</div>
      <div className="stack">{planned.length > 0 && <section className="stack" style={{ gap: 9 }}><h2>In Planung</h2><div className="card list">{planned.map((i) => { const w = items.filter((p) => p.parent_id === i.id && p.status === "wunsch"); return <ItemRow key={i.id} item={i} sub={w.length ? `Noch ${w.length} ${w.length === 1 ? "Teil" : "Teile"} zu kaufen, ${eur(w.reduce((n, p) => n + (p.price || 0), 0))}` : "Nichts mehr zu kaufen"} />; })}</div></section>}
      <section className="stack" style={{ gap: 9 }}><h2>Zuletzt eingetragen</h2><div className="card list">{recent.map((i) => <ItemRow key={i.id} item={i} sub={summary(i) || TYPES[i.type].label} />)}</div></section></div></div>}
    {add && <ItemForm initial={{}} types={Object.keys(TYPES)} onClose={() => setAdd(false)} onSaved={(i) => go(`/eintrag/${i.id}`)} />}{plan && <PlanDialog onClose={() => setPlan(false)} />}</>;
}

export function Search({ q }) {
  const { data } = useApp(), items = data.items.filter((i) => matches(data, i, q)), docs = data.docs.filter((d) => words(q).every((w) => `${d.title} ${d.body}`.toLowerCase().includes(w))), files = data.files.filter((f) => words(q).every((w) => f.name.toLowerCase().includes(w)));
  const loose = data.addresses.filter((a) => !a.item_id && words(q).every((w) => [a.ip, a.mac, a.mac?.replace(/:/g, ""), a.hostname].join(" ").toLowerCase().includes(w)));
  const ips = (i) => data.addresses.filter((a) => a.item_id === i.id && a.ip).map((a) => a.ip).join(", "), n = items.length + docs.length + files.length + loose.length;
  return <><Head title="Suche" sub={`${n} Treffer`} />{!n && <Empty title="Nichts gefunden">Gesucht wird in Namen, Modellen, Seriennummern, IPs, MACs, Notizen, Anleitungen und Dateinamen.</Empty>}
    {items.length > 0 && <div className="card list">{items.slice(0, 100).map((i) => <ItemRow key={i.id} item={i} sub={[TYPES[i.type].label, ips(i), summary(i)].filter(Boolean).join(" · ")} right={i.status !== "aktiv" && <Status s={i.status} />} />)}</div>}
    {loose.length > 0 && <div className="card list">{loose.map((a) => <button key={a.id} onClick={() => go(`/netzwerk/${a.network_id}`)}><span className="grow"><span className="strong">{a.hostname || "Unbekanntes Gerät"}</span><span className="mute small mono" style={{ display: "block" }}>{[a.ip, a.mac].filter(Boolean).join(" · ")}</span></span></button>)}</div>}
    {docs.length > 0 && <div className="card list">{docs.map((d) => <button key={d.id} onClick={() => go(`/dokument/${d.id}`)}><span className="strong">{d.title}</span></button>)}</div>}
    {files.length > 0 && <div className="card list">{files.map((f) => <button key={f.id} onClick={() => go(f.item_id ? `/eintrag/${f.item_id}` : `/dokument/${f.doc_id}`)}><span className="strong any">{f.name}</span></button>)}</div>}</>;
}

export function Devices({ tab }) {
  const power = tab === "strom", tabs = <div className="tabs"><button className="tab" aria-pressed={!power} onClick={() => go("/geraete")}>Geräte</button><button className="tab" aria-pressed={power} onClick={() => go("/geraete/strom")}>Stromkosten</button></div>;
  return power ? <PowerPage tabs={tabs} /> : <AreaPage area="geraete" tabs={tabs} sub="Handys, Monitore, Fernseher, Drucker und alles andere mit Stecker" emptyText="Trage dein erstes Gerät ein. Foto und Rechnung hängst du direkt mit dem Handy an." />;
}

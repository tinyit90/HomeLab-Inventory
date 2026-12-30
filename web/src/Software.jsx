import React, { useState } from "react";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { ArrowLeft, FileText, Pencil, Plus, Trash2 } from "lucide-react";
import { monthlyCost } from "../../shared/abo.js";
import { api, CopyText, Dialog, Empty, Err, eur, Field, go, Head, ItemPicks, SaveButtons, useAction, useApp } from "./ui.jsx";
import { ItemForm } from "./ItemForm.jsx";
import { ItemList } from "./Lists.jsx";
import { Files } from "./Files.jsx";

const textOf = (n) => (n?.type === "text" ? n.value : (n?.children || []).map(textOf).join(""));
const parts = { pre: ({ node, children }) => <div className="code"><pre>{children}</pre><CopyText text={textOf(node).replace(/\n$/, "")} label="Kopieren" /></div>, a: ({ node, ...p }) => <a {...p} target="_blank" rel="noreferrer" /> };
export const Md = ({ children }) => <div className="md"><Markdown remarkPlugins={[remarkGfm]} components={parts}>{children}</Markdown></div>;

export function DocForm({ initial, onClose, onSaved }) {
  const { data } = useApp(), { run, err, busy } = useAction(), [f, setF] = useState({ title: "", body: "", item_ids: [], ...initial }), [show, setShow] = useState(false);
  const save = async () => { const r = await run(() => (f.id ? api("PATCH", `/docs/${f.id}`, f) : api("POST", "/docs", f))); if (r) onSaved ? onSaved(r) : onClose(); };
  return <Dialog title={f.id ? "Dokument bearbeiten" : "Neues Dokument"} onClose={onClose} onSubmit={save} footer={<SaveButtons onClose={onClose} busy={busy} />}>
    <Field label="Titel *"><input autoFocus required value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="z. B. Proxmox neu aufsetzen" /></Field>
    <div className="field"><div className="row between"><span className="strong small">Text</span><button type="button" className="btn sm bare" onClick={() => setShow(!show)}>{show ? "Bearbeiten" : "Vorschau"}</button></div>{show ? <div className="card pad"><Md>{f.body}</Md></div> : <textarea aria-label="Text" className="mono" rows={12} value={f.body} onChange={(e) => setF({ ...f, body: e.target.value })} />}<span className="small mute">Befehle zwischen zwei Zeilen mit ``` bekommen einen Kopierknopf. PDFs fügst du nach dem Speichern hinzu.</span></div>
    {data.items.length > 0 && <div className="field"><span>Gehört zu</span><ItemPicks value={f.item_ids} onChange={(v) => setF({ ...f, item_ids: v })} items={data.items} /></div>}<Err>{err}</Err></Dialog>;
}

export function DocPage({ id }) {
  const { data } = useApp(), { run, err } = useAction(), [edit, setEdit] = useState(false), d = data.docs.find((x) => x.id === id);
  if (!d) return <Empty title="Dieses Dokument gibt es nicht mehr" />;
  const del = async () => confirm(`„${d.title}“ mit allen Dateien löschen?`) && (await run(() => api("DELETE", `/docs/${id}`))) && go("/software/dokumente");
  return <><div><button className="btn bare sm" onClick={() => go("/software/dokumente")}><ArrowLeft size={17} />Dokumente</button></div>
    <Head title={d.title} sub={`Geändert am ${new Date(d.updated_at).toLocaleDateString("de-DE")}`}><button className="btn" onClick={() => setEdit(true)}><Pencil size={17} />Bearbeiten</button><button className="ico" aria-label="Löschen" onClick={del}><Trash2 size={19} /></button></Head><Err>{err}</Err>
    {d.item_ids.length > 0 && <div className="row wrap">{d.item_ids.map((x) => { const i = data.items.find((y) => y.id === x); return i && <button key={x} className="tab" onClick={() => go(`/eintrag/${x}`)}>{i.name}</button>; })}</div>}
    {d.body && <section className="card pad"><Md>{d.body}</Md></section>}<Files doc={id} />{edit && <DocForm initial={d} onClose={() => setEdit(false)} />}</>;
}

export function Software({ tab }) {
  const { data } = useApp(), docs = tab === "dokumente", abos = data.items.map((i) => monthlyCost(i)).filter((n) => n != null), month = abos.reduce((n, x) => n + x, 0), [add, setAdd] = useState(false);
  return <><Head title="Software & Dokumente" sub="Programme, Lizenzen, Anleitungen und Handbücher"><button className="btn main" onClick={() => setAdd(true)}><Plus size={18} />{docs ? "Dokument" : "Programm"}</button></Head>
    <div className="tabs"><button className="tab" aria-pressed={!docs} onClick={() => go("/software")}>Programme & Lizenzen</button><button className="tab" aria-pressed={docs} onClick={() => go("/software/dokumente")}>Dokumente</button></div>
    {!docs && abos.length > 0 && <div className="card pad row wrap" style={{ gap: "4px 24px" }}><span>{abos.length === 1 ? "1 laufendes Abo" : `${abos.length} laufende Abos`}</span><span><b>{eur(month)}</b> im Monat</span><span><b>{eur(month * 12)}</b> im Jahr</span></div>}
    {!docs && <ItemList types={["software"]} empty={<Empty title="Noch keine Programme">Trage ein, was du benutzt, wann Lizenzen ablaufen und wo der Schlüssel liegt. Die Schlüssel selbst bleiben in Password Depot.</Empty>} />}
    {docs && (data.docs.length ? <div className="card list">{data.docs.map((d) => { const n = data.files.filter((f) => f.doc_id === d.id).length; return <button key={d.id} onClick={() => go(`/dokument/${d.id}`)}><span className="tile"><FileText size={20} /></span><span className="grow"><span className="strong any">{d.title}</span><span className="small mute" style={{ display: "block" }}>{[d.item_ids.map((x) => data.items.find((i) => i.id === x)?.name).filter(Boolean).join(", "), n && `${n} ${n === 1 ? "Datei" : "Dateien"}`].filter(Boolean).join(" · ") || "Nicht zugeordnet"}</span></span></button>; })}</div> : <Empty title="Noch keine Dokumente">Speichere Anleitungen, Befehle und PDF-Handbücher und verknüpfe sie mit deinen Geräten.</Empty>)}
    {add && (docs ? <DocForm initial={{}} onClose={() => setAdd(false)} onSaved={(d) => go(`/dokument/${d.id}`)} /> : <ItemForm initial={{ type: "software" }} onClose={() => setAdd(false)} onSaved={(i) => go(`/eintrag/${i.id}`)} />)}</>;
}

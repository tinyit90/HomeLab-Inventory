"use client";
import React, { useState } from "react";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { BookOpen, Plus, ArrowLeft } from "lucide-react";
import { uid, Modal, Field, Empty, SectionHead, RowActions, SearchBar, CopyText, ErrorNote, FormButtons, useSaver } from "./ui";

const textOf = (node) => (node?.type === "text" ? node.value : (node?.children || []).map(textOf).join(""));
const components = {
  pre: ({ node, children }) => <div className="codebox"><pre>{children}</pre><CopyText text={textOf(node).replace(/\n$/, "")} label="Kopieren" /></div>,
  a: ({ node, ...p }) => <a {...p} target="_blank" rel="noreferrer" />,
};
const Md = ({ children }) => <div className="md"><Markdown remarkPlugins={[remarkGfm]} components={components}>{children}</Markdown></div>;

export default function GuidesView({ db, api, canEdit, go, startId }) {
  const [form, setForm] = useState(null); const [q, setQ] = useState("");
  const guide = db.guides.find((g) => g.id === startId);
  const del = async (id) => { await api.remove("guides", id); await api.refresh(); go({ view: "guides" }); };
  const linked = (g) => db.devices.filter((d) => g.deviceIds.includes(d.id));
  const list = db.guides.filter((g) => [g.title, g.body].join(" ").toLowerCase().includes(q.trim().toLowerCase()));
  const editor = form && <GuideForm db={db} api={api} initial={form} onClose={() => setForm(null)} onDone={(g) => { setForm(null); go({ view: "guides", id: g.id }); }} />;
  if (guide) return (
    <div className="fade">
      <button className="btn btn-ghost" style={{ padding: "6px 8px", marginBottom: 8 }} onClick={() => go({ view: "guides" })}><ArrowLeft size={15} />Alle Anleitungen</button>
      <SectionHead title={guide.title} sub={`Geändert am ${new Date(guide.updatedAt).toLocaleDateString("de-DE")}`} action={canEdit && <RowActions onEdit={() => setForm(guide)} onDel={() => del(guide.id)} />} />
      {linked(guide).length > 0 && <div className="row" style={{ flexWrap: "wrap", gap: 6, marginBottom: 14 }}>{linked(guide).map((d) => <button key={d.id} className="chip" onClick={() => go({ view: "device", id: d.id })}>{d.name}</button>)}</div>}
      <div className="card" style={{ padding: 22 }}>{guide.body ? <Md>{guide.body}</Md> : <span style={{ color: "var(--mut)" }}>Noch kein Text.</span>}</div>
      {editor}
    </div>
  );
  return (
    <div className="fade">
      <SectionHead title="Anleitungen" sub="Installation, Befehle und Besonderheiten, verknüpft mit deinen Geräten" icon={<BookOpen size={22} color="var(--acc)" />} action={canEdit && <button className="btn btn-acc" onClick={() => setForm({})}><Plus size={15} />Anleitung</button>} />
      <SearchBar q={q} setQ={setQ} placeholder="Anleitungen durchsuchen…" />
      <div className="card scroll" style={{ overflow: "auto" }}>
        {list.length === 0 ? <Empty icon={BookOpen} text={q ? "Nichts gefunden" : "Noch keine Anleitungen"} hint={q ? "" : "Halte fest, wie du etwas installiert hast. Beim nächsten Mal sparst du dir die Suche."} /> : (
          <table><thead><tr><th>Titel</th><th>Geräte</th><th>Geändert</th></tr></thead><tbody>{list.map((g) => (
            <tr key={g.id}><td><button className="link" onClick={() => go({ view: "guides", id: g.id })}>{g.title}</button></td><td>{linked(g).map((d) => d.name).join(", ") || "—"}</td><td style={{ color: "var(--mut)" }}>{new Date(g.updatedAt).toLocaleDateString("de-DE")}</td></tr>))}</tbody></table>)}
      </div>
      {editor}
    </div>
  );
}

export function GuideForm({ db, api, initial, onClose, onDone }) {
  const [f, setF] = useState({ id: uid(), title: "", body: "", deviceIds: [], ...initial }); const [preview, setPreview] = useState(false);
  const { save, err, busy } = useSaver(api, "guides", onDone);
  const toggle = (id) => setF((p) => ({ ...p, deviceIds: p.deviceIds.includes(id) ? p.deviceIds.filter((x) => x !== id) : [...p.deviceIds, id] }));
  return (
    <Modal title={initial.id ? "Anleitung bearbeiten" : "Neue Anleitung"} onClose={onClose} wide>
      <div className="grid">
        <Field label="Titel *"><input autoFocus value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="z. B. Paperless neu aufsetzen" /></Field>
        <div>
          <div className="row" style={{ justifyContent: "space-between" }}><label>Text (Markdown, Befehle zwischen ```)</label><button className="btn btn-ghost" style={{ padding: "3px 8px" }} onClick={() => setPreview(!preview)}>{preview ? "Bearbeiten" : "Vorschau"}</button></div>
          {preview ? <div className="card" style={{ padding: 16, minHeight: 260 }}><Md>{f.body}</Md></div> : <textarea aria-label="Text" className="mono" rows={13} value={f.body} onChange={(e) => setF({ ...f, body: e.target.value })} />}
        </div>
        {db.devices.length > 0 && <Field label="Gehört zu"><div className="row" style={{ flexWrap: "wrap", gap: 6, maxHeight: 130, overflowY: "auto" }}>{[...db.devices].sort((a, b) => a.name.localeCompare(b.name, "de")).map((d) => { const on = f.deviceIds.includes(d.id); return <button key={d.id} aria-pressed={on} className="chip" style={on ? { color: "#1a1206", background: "var(--acc)" } : {}} onClick={() => toggle(d.id)}>{d.name}</button>; })}</div></Field>}
        <ErrorNote>{err}</ErrorNote>
        <FormButtons onClose={onClose} onSave={() => save(f)} busy={busy} />
      </div>
    </Modal>
  );
}

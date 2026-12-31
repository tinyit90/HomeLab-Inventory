import React, { useRef, useState } from "react";
import { FileText, Trash2, Upload } from "lucide-react";
import { FILE_KINDS } from "../../shared/catalog.js";
import { api, Err, useAction, useApp } from "./ui.jsx";

const size = (n) => (n < 1e6 ? `${Math.max(1, Math.round(n / 1024))} KB` : `${(n / 1048576).toFixed(1).replace(".", ",")} MB`);
export function Files({ item, doc, print, start }) {
  const { data } = useApp(), { run, err, busy } = useAction(), input = useRef(null), [kind, setKind] = useState(start || (doc ? "handbuch" : "rechnung"));
  const files = data.files.filter((f) => (item ? f.item_id === item : print ? f.print_id === print : f.doc_id === doc)), isPhoto = (f) => /^image\/(png|jpeg|webp|gif)$/.test(f.mime);
  const upload = (list) => run(async () => { for (const f of list) await api("POST", `/files?${new URLSearchParams({ ...(item ? { item } : print ? { print } : { doc }), kind: f.type.startsWith("image/") && kind !== "rechnung" ? "foto" : kind, name: f.name })}`, f, { "Content-Type": f.type || "application/octet-stream" }); });
  const del = (f) => confirm(`„${f.name}“ löschen?`) && run(() => api("DELETE", `/files/${f.id}`));
  return <section className="card pad stack">
    <h2>Dateien</h2>
    {files.some(isPhoto) && <div className="photos">{files.filter(isPhoto).map((f) => <a key={f.id} href={`/api/files/${f.id}`} target="_blank" rel="noreferrer"><img src={`/api/files/${f.id}`} alt={f.name} loading="lazy" /></a>)}</div>}
    {files.map((f) => <div key={f.id} className="row"><FileText size={18} className="mute" /><div className="grow"><a className="any" href={`/api/files/${f.id}`} target="_blank" rel="noreferrer">{f.name}</a><div className="small mute">{FILE_KINDS[f.kind]}, {size(f.size)}</div></div><button className="ico" aria-label={`${f.name} löschen`} onClick={() => del(f)}><Trash2 size={17} /></button></div>)}
    <Err>{err}</Err>
    <div className="row wrap"><select aria-label="Art der Datei" style={{ width: "auto" }} value={kind} onChange={(e) => setKind(e.target.value)}>{Object.entries(FILE_KINDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
      <button className="btn" disabled={busy} onClick={() => input.current.click()}><Upload size={17} />{busy ? "Lädt hoch…" : "Foto oder Datei hinzufügen"}</button><input ref={input} type="file" multiple hidden onChange={(e) => { upload([...e.target.files]); e.target.value = ""; }} /></div>
  </section>;
}

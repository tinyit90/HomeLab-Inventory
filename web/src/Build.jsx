import React, { useState } from "react";
import { CircleAlert, CircleCheck, CircleHelp, TriangleAlert, Plus, LogOut, PartyPopper, Copy } from "lucide-react";
import { SLOTS, summary, TYPES } from "../../shared/catalog.js";
import { checkBuild } from "../../shared/compat.js";
import { api, Dialog, Err, eur, Field, go, SaveButtons, Status, TypeIcon, useAction, useApp } from "./ui.jsx";
import { ItemForm } from "./ItemForm.jsx";

const LEVEL = { error: [CircleAlert, "var(--red)"], warn: [TriangleAlert, "var(--amber)"], info: [CircleHelp, "var(--blue)"], ok: [CircleCheck, "var(--acc)"] };

// Teil wählen: erst Vorhandenes aus dem Lager, sonst neu eintragen
function PartPicker({ pc, type, onClose }) {
  const { data } = useApp(), { run, err, busy } = useAction(), [fresh, setFresh] = useState(false);
  const free = data.items.filter((i) => i.type === type && !i.parent_id && ["lager", "wunsch"].includes(i.status));
  if (fresh) return <ItemForm initial={{ type, parent_id: pc.id, status: pc.status === "geplant" ? "wunsch" : "aktiv" }} onClose={onClose} />;
  const take = async (i) => (await run(() => api("PATCH", `/items/${i.id}`, { parent_id: pc.id }))) && onClose();
  return <Dialog title={`${TYPES[type].label} auswählen`} onClose={onClose} footer={<button className="btn main" onClick={() => setFresh(true)}><Plus size={17} />{pc.status === "geplant" ? "Neues Wunschteil" : "Neues Teil"}</button>}>
    <Err>{err}</Err>{free.length === 0 ? <p className="mute">Im Lager liegt nichts Passendes. Trage das Teil neu ein.</p> : <div className="card list">{free.map((i) => <button key={i.id} disabled={busy} onClick={() => take(i)}><span className="grow"><span className="strong any">{i.name}</span><span className="mute small" style={{ display: "block" }}>{summary(i)}</span></span><Status s={i.status} /></button>)}</div>}
  </Dialog>;
}

function TemplateDialog({ pc, onClose }) {
  const { say } = useApp(), { run, err, busy } = useAction(), [name, setName] = useState(pc.name);
  return <Dialog title="Als Vorlage speichern" onClose={onClose} onSubmit={async () => { if (await run(() => api("POST", `/pcs/${pc.id}/template`, { name }))) { say("Vorlage gespeichert"); onClose(); } }} footer={<SaveButtons onClose={onClose} busy={busy} />}><p className="mute">Die Vorlage merkt sich alle Teile mit Daten und Preisen, aber ohne Seriennummern, Rechnungen und Garantien.</p><Field label="Name der Vorlage"><input autoFocus value={name} onChange={(e) => setName(e.target.value)} /></Field><Err>{err}</Err></Dialog>;
}

export function Build({ pc }) {
  const { data, say } = useApp(), { run, err, busy } = useAction(), [pick, setPick] = useState(null), [tpl, setTpl] = useState(false);
  const parts = data.items.filter((i) => i.parent_id === pc.id && TYPES[i.type].part), { results, missing, power } = checkBuild(parts), planned = pc.status === "geplant";
  const total = parts.reduce((n, p) => n + (p.price || 0), 0), wish = parts.filter((p) => p.status === "wunsch"), noPrice = parts.filter((p) => p.price == null).length;
  const remove = (p) => (p.status === "wunsch" ? confirm(`Wunschteil „${p.name}“ löschen?`) && run(() => api("DELETE", `/items/${p.id}`)) : run(() => api("PATCH", `/items/${p.id}`, { parent_id: null })).then((r) => r && say("Liegt jetzt im Lager")));
  const bad = results.filter((r) => r.level === "error").length;
  const finish = () => (!bad || confirm("Laut Prüfung passen nicht alle Teile zusammen. Trotzdem als fertig markieren?")) && confirm(wish.length ? `Sind alle ${wish.length} Wunschteile gekauft und eingebaut?` : "Ist der PC fertig gebaut?") && run(() => api("POST", `/pcs/${pc.id}/finish`)).then((r) => r && say("Glückwunsch zum neuen PC!"));
  return <div className="build">
    <section className="card"><div className="row between wrap pad" style={{ paddingBottom: 6 }}><h2>Teile</h2><div className="row wrap">{parts.length > 0 && <button className="btn sm" onClick={() => setTpl(true)}><Copy size={16} />Als Vorlage speichern</button>}{planned && parts.length > 0 && <button className="btn sm main" disabled={busy} onClick={finish}><PartyPopper size={16} />Fertig gebaut</button>}</div></div>
      {err && <div className="pad"><Err>{err}</Err></div>}
      <div className="slots">{SLOTS.map((s) => { const list = parts.filter((p) => p.type === s.type); return <div key={s.type} className={"slot" + (list.length ? " full" : "")}><span className="tile"><TypeIcon type={s.type} /></span><div className="grow">
        <div className="small mute">{s.many ? TYPES[s.type].plural : TYPES[s.type].label}</div>
        {list.map((p) => <div key={p.id} className="part"><div className="grow"><button className="link" onClick={() => go(`/eintrag/${p.id}`)}>{p.name}</button><div className="small mute any">{[summary(p), p.price != null && eur(p.price)].filter(Boolean).join(" · ")}</div>{p.status !== "aktiv" && <Status s={p.status} />}</div><button className="ico" title={p.status === "wunsch" ? "Entfernen" : "Ausbauen und ins Lager legen"} aria-label={`${p.name} ${p.status === "wunsch" ? "entfernen" : "ausbauen"}`} onClick={() => remove(p)}><LogOut size={17} /></button></div>)}
        {(!list.length || s.many) && <button className="btn bare sm" style={{ marginLeft: -11 }} onClick={() => setPick(s.type)}><Plus size={16} />{list.length ? "Weiteres" : "Teil wählen"}</button>}
      </div></div>; })}</div>
    </section>
    <div className="stack"><section className="card pad"><h2 style={{ marginBottom: 6 }}>Passt das zusammen?</h2>
      {results.length === 0 && <p className="mute">Sobald zwei Teile drin sind, prüfe ich Sockel, RAM, Platz und Strom.</p>}
      {results.map((r, i) => { const [I, color] = LEVEL[r.level]; return <div key={i} className="check"><I size={18} color={color} aria-hidden /><span>{r.text}</span></div>; })}
      {parts.length > 0 && missing.length > 0 && <p className="mute" style={{ paddingTop: 8 }}>Fehlt noch: {missing.map((t) => TYPES[t].label).join(", ")}</p>}
      {power && !parts.some((p) => p.type === "psu") && <p style={{ paddingTop: 8 }}>Empfohlenes Netzteil: ab {power.advised} W</p>}
      {results.length > 0 && <p className="small mute" style={{ paddingTop: 8 }}>Geprüft wird nur, was eingetragen ist. Sieh vor dem Kauf auch in der CPU-Liste des Mainboards nach.</p>}
    </section>
    <section className="card pad"><h2>Kosten</h2><div style={{ fontSize: 28, fontWeight: 700, letterSpacing: "-.02em" }}>{eur(total)}</div>{wish.length > 0 && <p>davon noch zu kaufen: <b>{eur(wish.reduce((n, p) => n + (p.price || 0), 0))}</b></p>}{noPrice > 0 && <p className="small mute">{noPrice === 1 ? "Bei 1 Teil fehlt" : `Bei ${noPrice} Teilen fehlt`} der Preis.</p>}</section></div>
    {pick && <PartPicker pc={pc} type={pick} onClose={() => setPick(null)} />}{tpl && <TemplateDialog pc={pc} onClose={() => setTpl(false)} />}
  </div>;
}

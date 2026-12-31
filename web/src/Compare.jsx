import React, { useState } from "react";
import { SLOTS, summary, TYPES } from "../../shared/catalog.js";
import { checkBuild } from "../../shared/compat.js";
import { Empty, eur, Field, go, useApp } from "./ui.jsx";

export function Compare() {
  const { data } = useApp(), pcs = data.items.filter((i) => i.type === "pc" && i.status !== "verkauft"), planned = [...pcs].sort((a, b) => (b.status === "geplant") - (a.status === "geplant")), [ids, setIds] = useState([planned[0]?.id || "", planned[1]?.id || ""]);
  if (pcs.length < 2) return <Empty title="Dafür brauchst du zwei PCs">Plane einen zweiten, am schnellsten aus einer Vorlage. Dann siehst du beide nebeneinander.</Empty>;
  const cols = ids.map((id) => { const pc = pcs.find((p) => p.id === id), parts = data.items.filter((i) => i.parent_id === id && TYPES[i.type].part); return { pc, parts, sum: parts.reduce((n, p) => n + (p.price || 0), 0), open: parts.filter((p) => p.price == null).length, check: checkBuild(parts) }; }), [a, b] = cols, diff = b.sum - a.sum, key = (c, t) => c.parts.filter((p) => p.type === t).map((p) => p.name).sort().join("|");
  return <div className="stack"><div className="cols">{ids.map((id, n) => <Field key={n} label={n ? "Zweiter PC" : "Erster PC"}><select value={id} onChange={(e) => setIds(ids.map((x, j) => (j === n ? e.target.value : x)))}>{pcs.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></Field>)}</div>
    {a.pc && b.pc && a !== b && ids[0] !== ids[1] && <p><b>{diff === 0 ? "Beide kosten gleich viel." : `${diff > 0 ? b.pc.name : a.pc.name} ist ${eur(Math.abs(diff))} teurer.`}</b>{(a.open > 0 || b.open > 0) && <span className="mute"> Bei einigen Teilen fehlt der Preis.</span>}</p>}
    <div className="card scroll"><table className="compare"><thead><tr><th />{cols.map((c, i) => <th key={i}>{c.pc && <button className="link" onClick={() => go(`/eintrag/${c.pc.id}`)}>{c.pc.name}</button>}</th>)}</tr></thead><tbody>
      {SLOTS.filter((s) => cols.some((c) => c.parts.some((p) => p.type === s.type))).map((s) => <tr key={s.type} style={key(a, s.type) !== key(b, s.type) ? { background: "var(--amber-soft)" } : {}}><th scope="row">{TYPES[s.type].label}</th>{cols.map((c, i) => <td key={i}>{c.parts.filter((p) => p.type === s.type).map((p) => <div key={p.id} style={{ marginBottom: 4 }}><span className="strong any">{p.name}</span><div className="small mute">{[summary(p), p.price != null && eur(p.price)].filter(Boolean).join(" · ")}</div></div>)}</td>)}</tr>)}
      <tr><th scope="row">Preis</th>{cols.map((c, i) => <td key={i}><b>{eur(c.sum)}</b></td>)}</tr>
      <tr><th scope="row">Prüfung</th>{cols.map((c, i) => { const bad = c.check.results.filter((r) => r.level === "error"); return <td key={i}>{bad.length ? bad.map((r) => <div key={r.text} style={{ color: "var(--red)" }}>{r.text}</div>) : c.check.missing.length ? <span className="mute">Fehlt noch: {c.check.missing.map((t) => TYPES[t].label).join(", ")}</span> : "Keine Probleme gefunden"}</td>; })}</tr>
      {cols.some((c) => c.check.power) && <tr><th scope="row">Max. Verbrauch</th>{cols.map((c, i) => <td key={i}>{c.check.power ? `ca. ${c.check.power.max} W` : "unbekannt"}</td>)}</tr>}</tbody></table></div><p className="small mute">Gelb markiert sind die Unterschiede.</p></div>;
}

"use client";
import React, { useState } from "react";
import { Modal, Field, G2, PwField, ErrorNote, FormButtons } from "./ui";

const STATUS = { new: ["neu", "var(--ok)"], moved: ["IP geändert", "var(--warn)"], known: ["bekannt", "var(--mut)"], conflict: ["Konflikt", "var(--dng)"], outside: ["anderes Netz", "var(--dim)"] };
const post = async (url, body) => {
  const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || "Anfrage fehlgeschlagen.");
  return d;
};

export default function FritzImport({ db, api, net, onClose }) {
  const [f, setF] = useState({ host: net.gateway || "", user: "", password: "" });
  const [rows, setRows] = useState(null); const [done, setDone] = useState(null);
  const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);
  const set = (k, v) => setF((p) => ({ ...p, [k]: v }));
  const patch = (i, p) => setRows((rs) => rs.map((r, j) => (j === i ? { ...r, ...p } : r)));
  const run = async (fn) => { setErr(""); setBusy(true); try { await fn(); } catch (e) { setErr(e.message); } finally { setBusy(false); } };
  const scan = () => run(async () => {
    const d = await post("/api/fritz/scan", { ...f, networkId: net.id });
    const order = Object.keys(STATUS);
    setRows(d.hosts.map((h) => ({ ...h, pick: ["new", "moved", "known"].includes(h.status), categoryId: "" })).sort((a, b) => order.indexOf(a.status) - order.indexOf(b.status) || b.active - a.active || a.name.localeCompare(b.name, "de")));
  });
  const take = () => run(async () => { setDone(await post("/api/fritz/import", { networkId: net.id, hosts: rows.filter((r) => r.pick) })); await api.refresh(); });
  const picked = rows?.filter((r) => r.pick).length;

  if (done) return <Modal title="Fertig" onClose={onClose}><p style={{ marginTop: 0 }}>{done.created} neu eingetragen, {done.updated} aktualisiert{done.skipped ? `, ${done.skipped} übersprungen` : ""}.</p><div className="row" style={{ justifyContent: "flex-end" }}><button className="btn btn-acc" onClick={onClose}>Schließen</button></div></Modal>;
  return (
    <Modal title={`FRITZ!Box einlesen · ${net.name}`} onClose={onClose} wide>
      {!rows ? (
        <div className="grid">
          <p style={{ margin: 0, color: "var(--mut)" }}>Liest nur die Geräteliste und ändert nichts an der FRITZ!Box. Nimm die Box, die in diesem Netz die Adressen vergibt. Das Passwort wird nicht gespeichert.</p>
          <Field label="IP der FRITZ!Box"><input className="mono" value={f.host} onChange={(e) => set("host", e.target.value)} /></Field>
          <G2><Field label="FRITZ!Box-Benutzer"><input autoComplete="off" value={f.user} onChange={(e) => set("user", e.target.value)} /></Field><Field label="Passwort"><PwField value={f.password} onChange={(v) => set("password", v)} /></Field></G2>
          <p style={{ margin: 0, fontSize: 12.5, color: "var(--mut)" }}>In der FRITZ!Box muss „Zugriff für Anwendungen zulassen“ aktiv sein (Heimnetz → Netzwerk → Netzwerkeinstellungen).</p>
          <ErrorNote>{err}</ErrorNote>
          <FormButtons onClose={onClose} onSave={scan} busy={busy} label="Geräte suchen" />
        </div>
      ) : (
        <div className="grid">
          <p style={{ margin: 0, color: "var(--mut)" }}>{rows.length} Geräte gefunden. Mit einer Kategorie wird gleich ein Gerät im Inventar angelegt, sonst nur die Adresse.</p>
          <div className="scroll" style={{ overflowX: "auto" }}>
            <table>
              <thead><tr><th></th><th>Name</th><th>IP / MAC</th><th>Status</th><th>Im Inventar anlegen</th></tr></thead>
              <tbody>{rows.map((r, i) => { const [label, color] = STATUS[r.status]; const off = r.status === "conflict" || r.status === "outside"; return (
                <tr key={i} style={off ? { opacity: .7 } : {}}>
                  <td><input type="checkbox" aria-label={`${r.name} übernehmen`} style={{ width: "auto" }} disabled={off} checked={r.pick} onChange={(e) => patch(i, { pick: e.target.checked })} /></td>
                  <td><b>{r.deviceName || r.name || "ohne Namen"}</b><div style={{ fontSize: 11.5, color: "var(--mut)" }}>{r.active ? "online" : "offline"}{r.label && ` · ${r.label}`}</div></td>
                  <td className="mono" style={{ fontSize: 12 }}>{r.ip || "—"}<div style={{ color: "var(--dim)" }}>{r.mac}</div></td>
                  <td><span className="chip" style={{ color, borderColor: "currentColor" }}>{label}</span>{r.status === "moved" && r.knownIp && <div style={{ fontSize: 11, color: "var(--mut)" }}>vorher {r.knownIp}</div>}{r.status === "conflict" && <div style={{ fontSize: 11, color: "var(--mut)" }}>{r.holder ? `IP gehört ${r.holder}` : `fest eingetragen: ${r.knownIp}`}</div>}</td>
                  <td>{r.status === "new" && <select aria-label="Kategorie" value={r.categoryId} disabled={!r.pick} onChange={(e) => patch(i, { categoryId: e.target.value })}><option value="">nur Adresse</option>{db.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>}</td>
                </tr>); })}</tbody>
            </table>
          </div>
          <ErrorNote>{err}</ErrorNote>
          <FormButtons onClose={onClose} onSave={take} busy={busy || !picked} label={`${picked} übernehmen`} />
        </div>
      )}
    </Modal>
  );
}

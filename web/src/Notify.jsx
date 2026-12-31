import React, { useState } from "react";
import { Bell } from "lucide-react";
import { api, CopyText, Err, Field, useAction, useApp } from "./ui.jsx";

const random = () => "hauslab-" + [...crypto.getRandomValues(new Uint8Array(12))].map((b) => "abcdefghijkmnpqrstuvwxyz23456789"[b % 32]).join("");
export function Notify() {
  const { data, say } = useApp(), { run, err, busy } = useAction(), n = data.notify, [f, setF] = useState(() => ({ enabled: n?.enabled ?? true, server: n?.server || "https://ntfy.sh", topic: n?.topic || random(), token: "" })), on = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const save = (enabled = f.enabled) => run(() => api("POST", "/settings/notify", { ...f, enabled, app: location.origin }));
  const test = () => run(async () => { await api("POST", "/settings/notify", { ...f, enabled: true, app: location.origin }); await api("POST", "/settings/notify/test"); setF({ ...f, enabled: true, token: "" }); say("Gesendet. Schau auf dein Handy."); });
  return <form className="card pad stack" onSubmit={async (e) => { e.preventDefault(); if (await save()) { setF({ ...f, token: "" }); say("Gespeichert"); } }}><div className="row between"><h2>Nachrichten aufs Handy</h2>{n?.enabled && <span className="chip green">an</span>}</div>
    <p className="mute">Erinnert dich ab 9 Uhr an Kündigungsfristen, Garantien, Wartung und verliehene Sachen.</p>
    <ol style={{ margin: 0, paddingLeft: 20 }}><li>Installiere die kostenlose App <b>ntfy</b> aus dem App- oder Play-Store.</li><li>Tippe dort auf <b>+</b> und trage dieses Thema ein: <CopyText text={f.topic} /></li><li>Klicke hier auf „Einschalten und testen“.</li></ol>
    <p className="small mute">Die Nachrichten laufen über den Server von ntfy. Sie enthalten den Namen des Eintrags und den Termin. Behandle das Thema wie ein Passwort: Wer es kennt, kann mitlesen.</p>
    <details><summary>Eigener ntfy-Server</summary><div className="stack"><Field label="Server"><input className="mono" value={f.server} onChange={on("server")} /></Field><Field label="Thema"><input className="mono" value={f.topic} onChange={on("topic")} /></Field><Field label="Zugangstoken (falls nötig)"><input type="password" autoComplete="off" value={f.token} onChange={on("token")} placeholder={n?.has_token ? "gespeichert" : ""} /></Field><div><button className="btn sm" disabled={busy}>Speichern</button></div></div></details>
    <Err>{err}</Err><div className="row wrap"><button type="button" className="btn main" disabled={busy} onClick={test}><Bell size={17} />{n?.enabled ? "Test senden" : "Einschalten und testen"}</button>{n?.enabled && <button type="button" className="btn" disabled={busy} onClick={async () => { if (await save(false)) { setF({ ...f, enabled: false }); say("Ausgeschaltet"); } }}>Ausschalten</button>}</div></form>;
}

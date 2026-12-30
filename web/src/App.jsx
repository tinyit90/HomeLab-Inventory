import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AppWindow, Archive, House, MonitorSmartphone, Network as Net, PcCase, Search as Lens, Settings as Gear } from "lucide-react";
import { api, Ctx, Err, Field } from "./ui.jsx";
import { AreaPage, Search, Start, Workshop } from "./Lists.jsx";
import { ItemPage } from "./ItemPage.jsx";
import { Network } from "./Network.jsx";
import { DocPage, Software } from "./Software.jsx";
import { Settings } from "./Settings.jsx";
import { TYPES } from "../../shared/catalog.js";

const NAV = [["", "Übersicht", House, "Start"], ["werkstatt", "PC-Werkstatt", PcCase, "PCs"], ["geraete", "Geräte", MonitorSmartphone], ["netzwerk", "Netzwerk", Net], ["software", "Software & Dokumente", AppWindow, "Software"], ["lager", "Lager", Archive]];
const store = { get: (k) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* privater Modus */ } } };
const route = () => location.hash.replace(/^#\/?/, "").split("/").map(decodeURIComponent);

function Gate({ ready, onIn }) {
  const [f, setF] = useState({ name: "", password: "" }), [err, setErr] = useState(""), [busy, setBusy] = useState(false);
  const send = async (e) => { e.preventDefault(); setErr(""); setBusy(true); try { await api("POST", ready ? "/login" : "/setup", f); await onIn(); } catch (x) { setErr(x.message); setBusy(false); } };
  return <div className="gatebox"><form className="card pad stack" onSubmit={send}><div className="brand" style={{ padding: 0 }}><span className="logo"><House size={19} /></span>HausLab</div><p className="mute">{ready ? "Bitte melde dich an." : "Willkommen! Lege ein Passwort fest, damit nur du hineinkommst."}</p>
    {!ready && <Field label="Dein Name"><input autoFocus value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>}<input hidden autoComplete="username" value="hauslab" readOnly />
    <Field label={ready ? "Passwort" : "Passwort (mindestens 8 Zeichen)"}><input type="password" autoFocus={ready} required minLength={ready ? 1 : 8} autoComplete={ready ? "current-password" : "new-password"} value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} /></Field><Err>{err}</Err><button className="btn main" disabled={busy}>{ready ? "Anmelden" : "Loslegen"}</button></form></div>;
}

export default function App() {
  const [me, setMe] = useState(null), [data, setData] = useState(null), [fatal, setFatal] = useState(""), [path, setPath] = useState(route), [q, setQ] = useState(""), [toast, setToast] = useState(""), [theme, setThemeState] = useState(store.get("theme") || "auto"), timer = useRef();
  const reload = useCallback(async () => setData(await api("GET", "/data")), []);
  const check = useCallback(async () => { try { setFatal(""); const m = await api("GET", "/me"); if (m.user) await reload(); setMe(m); } catch (e) { setFatal(e.message); } }, [reload]);
  const say = useCallback((t) => { setToast(t); clearTimeout(timer.current); timer.current = setTimeout(() => setToast(""), 2800); }, []);
  useEffect(() => { check(); const hash = () => { setPath(route()); setQ(""); scrollTo(0, 0); }, out = () => setMe({ ready: true, user: null }); addEventListener("hashchange", hash); addEventListener("hauslab-login", out); return () => { removeEventListener("hashchange", hash); removeEventListener("hauslab-login", out); }; }, [check]);
  useEffect(() => { const m = matchMedia("(prefers-color-scheme: dark)"), set = () => { document.documentElement.dataset.theme = theme === "auto" ? (m.matches ? "dark" : "light") : theme; }; set(); m.addEventListener("change", set); return () => m.removeEventListener("change", set); }, [theme]);
  const ctx = useMemo(() => ({ data, reload, say, theme, setTheme: (t) => { store.set("theme", t); setThemeState(t); }, logout: async () => { await api("POST", "/logout"); setData(null); setMe({ ready: true, user: null }); } }), [data, reload, say, theme]);
  if (fatal) return <div className="gatebox"><div className="card pad stack"><p>{fatal}</p><button className="btn" onClick={check}>Noch einmal versuchen</button></div></div>;
  if (!me) return null;
  if (!me.user || !data) return <Gate key={String(me.ready)} ready={me.ready} onIn={check} />;
  const [page, sub] = path, area = page === "eintrag" ? TYPES[data.items.find((i) => i.id === sub)?.type]?.area : page === "dokument" ? "software" : page, cur = (k) => (area === k ? "page" : undefined);
  const view = q.trim() ? <Search q={q} /> : page === "eintrag" ? <ItemPage key={sub} id={sub} /> : page === "dokument" ? <DocPage key={sub} id={sub} /> : page === "werkstatt" ? <Workshop /> : page === "netzwerk" ? <Network sub={sub} /> : page === "software" ? <Software key={sub} tab={sub} /> : page === "einstellungen" ? <Settings />
    : page === "geraete" ? <AreaPage key={page} area={page} sub="Handys, Monitore, Fernseher, Drucker und alles andere mit Stecker" emptyText="Trage dein erstes Gerät ein. Foto und Rechnung hängst du direkt mit dem Handy an." /> : page === "lager" ? <AreaPage key={page} area={page} sub="Kabel, Filament, Düsen und Ersatzteile" emptyText="Was liegt in deinen Schubladen? Einzelne PC-Teile gehören in die PC-Werkstatt." /> : <Start />;
  return <Ctx.Provider value={ctx}><div className="shell">
    <nav className="side" aria-label="Hauptmenü"><div className="brand"><span className="logo"><House size={19} /></span>HausLab</div>{NAV.map(([k, l, I]) => <a key={k} className="nav" href={"#/" + k} aria-current={cur(k)}><I size={19} />{l}</a>)}<a className="nav" style={{ marginTop: "auto" }} href="#/einstellungen" aria-current={cur("einstellungen")}><Gear size={19} />Einstellungen</a></nav>
    <div className="content"><div className="top"><div className="in"><div className="find"><Lens size={18} aria-hidden /><input type="search" aria-label="Alles durchsuchen" placeholder="Gerät, IP, Seriennummer …" value={q} onChange={(e) => setQ(e.target.value)} /></div><a className="ico" style={{ width: 42, height: 42 }} href="#/einstellungen" aria-label="Einstellungen"><Gear size={20} /></a></div></div><main className="page">{view}</main></div>
    <nav className="bottom" aria-label="Menü">{NAV.map(([k, l, I, short]) => <a key={k} href={"#/" + k} aria-current={cur(k)}><I size={21} />{short || l}</a>)}</nav></div>{toast && <div className="toast" role="status">{toast}</div>}</Ctx.Provider>;
}

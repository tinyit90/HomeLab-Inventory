import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AppWindow, Archive, Box, Ellipsis, House, Map as MapIcon, MonitorSmartphone, Network as Net, PcCase, Printer, Search as Lens, Settings as Gear } from "lucide-react";
import { api, Ctx, Err, Field, go, Head } from "./ui.jsx";
import { Devices, Printing, Search, Start, Stock, Workshop } from "./Lists.jsx";
import { PrintPage } from "./Diary.jsx";
import { PlanPage } from "./Plan.jsx";
import { ItemPage } from "./ItemPage.jsx";
import { Network } from "./Network.jsx";
import { DocPage, Software } from "./Software.jsx";
import { Print } from "./Print.jsx";
import { Settings } from "./Settings.jsx";
import { registerTypes, TYPES } from "../../shared/catalog.js";

const NAV = [["", "Übersicht", House, "Start"], ["werkstatt", "PC-Werkstatt", PcCase, "PCs"], ["geraete", "Geräte", MonitorSmartphone], ["druck3d", "3D-Druck", Box], ["netzwerk", "Netzwerk", Net], ["plan", "Hausplan", MapIcon], ["software", "Software & Dokumente", AppWindow, "Software"], ["lager", "Lager", Archive]];
// Am Handy ist unten Platz für sechs Punkte, der Rest liegt unter „Mehr“
const MORE = ["plan", "software", "lager", "einstellungen", "drucken"];
const store = { get: (k) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* privater Modus */ } } };
const route = () => location.hash.replace(/^#\/?/, "").split("/").map(decodeURIComponent);

function Gate({ ready, onIn }) {
  const [f, setF] = useState({ name: "", password: "" }), [err, setErr] = useState(""), [busy, setBusy] = useState(false);
  const send = async (e) => { e.preventDefault(); setErr(""); setBusy(true); try { await api("POST", ready ? "/login" : "/setup", f); await onIn(); } catch (x) { setErr(x.message); setBusy(false); } };
  return <div className="gatebox"><form className="card pad stack" onSubmit={send}><div className="brand" style={{ padding: 0 }}><span className="logo"><House size={19} /></span>HausLab</div><p className="mute">{ready ? "Bitte melde dich an." : "Willkommen! Lege ein Passwort fest, damit nur du hineinkommst."}</p>
    {!ready && <Field label="Dein Name"><input autoFocus value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>}<input hidden autoComplete="username" value="hauslab" readOnly />
    <Field label={ready ? "Passwort" : "Passwort (mindestens 8 Zeichen)"}><input type="password" autoFocus={ready} required minLength={ready ? 1 : 8} autoComplete={ready ? "current-password" : "new-password"} value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} /></Field><Err>{err}</Err><button className="btn main" disabled={busy}>{ready ? "Anmelden" : "Loslegen"}</button></form></div>;
}

const More = () => <><Head title="Mehr" /><div className="card list">{[...NAV.filter(([k]) => MORE.includes(k)), ["drucken", "Drucken", Printer], ["einstellungen", "Einstellungen", Gear]].map(([k, l, I]) => <button key={k} onClick={() => go("/" + k)}><span className="tile"><I size={20} /></span><span className="strong">{l}</span></button>)}</div></>;

export default function App() {
  const [me, setMe] = useState(null), [data, setData] = useState(null), [fatal, setFatal] = useState(""), [path, setPath] = useState(route), [q, setQ] = useState(""), [toast, setToast] = useState(""), [online, setOnline] = useState({}), [theme, setThemeState] = useState(store.get("theme") || "auto"), timer = useRef();
  const reload = useCallback(async () => { const d = await api("GET", "/data"); registerTypes(d.types); setData(d); }, []);
  const check = useCallback(async () => { try { setFatal(""); const m = await api("GET", "/me"); if (m.user) await reload(); setMe(m); } catch (e) { setFatal(e.message); } }, [reload]);
  const say = useCallback((t) => { setToast(t); clearTimeout(timer.current); timer.current = setTimeout(() => setToast(""), 2800); }, []);
  useEffect(() => { check(); const hash = () => { setPath(route()); setQ(""); scrollTo(0, 0); }, out = () => setMe({ ready: true, user: null }); addEventListener("hashchange", hash); addEventListener("hauslab-login", out); return () => { removeEventListener("hashchange", hash); removeEventListener("hauslab-login", out); }; }, [check]);
  useEffect(() => { const m = matchMedia("(prefers-color-scheme: dark)"), set = () => { document.documentElement.dataset.theme = theme === "auto" ? (m.matches ? "dark" : "light") : theme; }; set(); m.addEventListener("change", set); return () => m.removeEventListener("change", set); }, [theme]);
  useEffect(() => { if (!me?.user) return; const load = () => document.hidden || api("GET", "/online").then((r) => setOnline(r.online)).catch(() => {}); load(); const t = setInterval(load, 60000); return () => clearInterval(t); }, [me]);
  const ctx = useMemo(() => ({ data, online, reload, say, theme, setTheme: (t) => { store.set("theme", t); setThemeState(t); }, logout: async () => { await api("POST", "/logout"); setData(null); setMe({ ready: true, user: null }); } }), [data, online, reload, say, theme]);
  if (fatal) return <div className="gatebox"><div className="card pad stack"><p>{fatal}</p><button className="btn" onClick={check}>Noch einmal versuchen</button></div></div>;
  if (!me) return null;
  if (!me.user || !data) return <Gate key={String(me.ready)} ready={me.ready} onIn={check} />;
  const [page, sub] = path, area = page === "eintrag" ? TYPES[data.items.find((i) => i.id === sub)?.type]?.area : page === "dokument" ? "software" : page === "druck" ? "druck3d" : page, cur = (k) => (area === k ? "page" : undefined);
  const view = q.trim() ? <Search q={q} /> : page === "eintrag" ? <ItemPage key={sub} id={sub} /> : page === "dokument" ? <DocPage key={sub} id={sub} /> : page === "druck" ? <PrintPage key={sub} id={sub} /> : page === "plan" ? <PlanPage key={sub} id={sub} /> : page === "werkstatt" ? <Workshop /> : page === "netzwerk" ? <Network sub={sub} /> : page === "software" ? <Software key={sub} tab={sub} /> : page === "einstellungen" ? <Settings />
    : page === "geraete" ? <Devices key={sub} tab={sub} /> : page === "druck3d" ? <Printing key={sub} tab={sub} /> : page === "mehr" ? <More /> : page === "drucken" ? <Print /> : page === "lager" ? <Stock key={sub} tab={sub} /> : <Start />;
  return <Ctx.Provider value={ctx}><div className="shell">
    <nav className="side" aria-label="Hauptmenü"><div className="brand"><span className="logo"><House size={19} /></span>HausLab</div>{NAV.map(([k, l, I]) => <a key={k} className="nav" href={"#/" + k} aria-current={cur(k)}><I size={19} />{l}</a>)}<a className="nav" style={{ marginTop: "auto" }} href="#/drucken" aria-current={cur("drucken")}><Printer size={19} />Drucken</a><a className="nav" href="#/einstellungen" aria-current={cur("einstellungen")}><Gear size={19} />Einstellungen</a></nav>
    <div className="content"><div className="top"><div className="in"><div className="find"><Lens size={18} aria-hidden /><input type="search" aria-label="Alles durchsuchen" placeholder="Gerät, IP, Seriennummer …" value={q} onChange={(e) => setQ(e.target.value)} /></div><a className="ico" style={{ width: 42, height: 42 }} href="#/einstellungen" aria-label="Einstellungen"><Gear size={20} /></a></div></div><main className="page">{view}</main></div>
    <nav className="bottom" aria-label="Menü">{NAV.filter(([k]) => !MORE.includes(k)).map(([k, l, I, short]) => <a key={k} href={"#/" + k} aria-current={cur(k)}><I size={21} />{short || l}</a>)}<a href="#/mehr" aria-current={page === "mehr" || MORE.includes(area) ? "page" : undefined}><Ellipsis size={21} />Mehr</a></nav></div>{toast && <div className="toast" role="status">{toast}</div>}</Ctx.Provider>;
}

// Prüft, ob die Teile eines PCs zusammenpassen.
// level: error = passt nicht, warn = nachsehen, info = Angabe fehlt, ok = passt
import { SLOTS, TYPES } from "./catalog.js";

const norm = (v) => String(v ?? "").toLowerCase().replace(/^(intel|amd|sockel|socket)\s*/, "").replace(/[\s_-]/g, "");
const sum = (list, key) => list.reduce((n, p) => n + (Number(p.specs[key]) || 0), 0);

export function checkBuild(parts) {
  const out = [];
  const add = (level, text) => out.push({ level, text });
  const of = (t) => parts.filter((p) => p.type === t);
  const [cpu] = of("cpu"), [board] = of("board"), [psu] = of("psu"), [cooler] = of("cooler"), [box] = of("case");
  const ram = of("ram"), gpus = of("gpu"), drives = of("drive").filter((d) => d.specs.place !== "extern");
  const has = (p, k) => p && p.specs[k] != null && p.specs[k] !== "" && !(Array.isArray(p.specs[k]) && !p.specs[k].length);
  // Prüft nur, wenn beide Angaben da sind; sonst sagt die Meldung, was fehlt.
  const both = (a, ka, b, kb, what, test) => {
    if (!a || !b) return;
    const missing = [[a, ka], [b, kb]].filter(([p, k]) => !has(p, k)).map(([p, k]) => `„${TYPES[p.type].fields.find((x) => x.key === k).label}“ bei ${p.name}`);
    if (missing.length) add("info", `${what} nicht prüfbar. Es fehlt: ${missing.join(" und ")}.`);
    else test(a.specs[ka], b.specs[kb]);
  };

  both(cpu, "socket", board, "socket", "Prozessor und Mainboard", (a, b) =>
    norm(a) === norm(b) ? add("ok", `Prozessor passt auf das Mainboard (${b}).`) : add("error", `Prozessor braucht Sockel ${a}, das Mainboard hat ${b}.`));
  for (const r of ram) both(r, "ram_type", board, "ram_type", "Arbeitsspeicher", (a, b) =>
    a === b ? add("ok", `Arbeitsspeicher passt (${a}).`) : add("error", `${r.name} ist ${a}, das Mainboard braucht ${b}.`));
  for (const r of ram) if (r.specs.module_form === "SO-DIMM" && has(board, "form") && board.specs.form !== "Mini-ITX") add("warn", `${r.name} ist Laptop-Speicher (SO-DIMM). Passt der ins Mainboard?`);
  const modules = ram.reduce((n, r) => n + (Number(r.specs.modules) || 1), 0), gb = sum(ram, "size");
  if (ram.length && has(board, "ram_slots") && modules > board.specs.ram_slots) add("error", `${modules} RAM-Riegel, aber nur ${board.specs.ram_slots} Steckplätze.`);
  if (has(board, "ram_max") && gb > board.specs.ram_max) add("error", `${gb} GB RAM, das Mainboard schafft höchstens ${board.specs.ram_max} GB.`);

  both(board, "form", box, "boards", "Mainboard und Gehäuse", (a, b) =>
    b.includes(a) ? add("ok", `Mainboard (${a}) passt ins Gehäuse.`) : add("error", `Das Gehäuse nimmt kein ${a}-Mainboard auf.`));
  for (const g of gpus) both(g, "length", box, "gpu_max", "Länge der Grafikkarte", (a, b) =>
    a <= b ? add("ok", `Grafikkarte passt ins Gehäuse (${a} von ${b} mm).`) : add("error", `Grafikkarte ist ${a} mm lang, im Gehäuse ist Platz für ${b} mm.`));
  both(cooler, "sockets", cpu, "socket", "Kühler und Prozessor", (a, b) =>
    String(a).split(/[,;/]/).map(norm).includes(norm(b)) ? add("ok", `Kühler passt auf ${b}.`) : add("error", `Der Kühler ist nicht für Sockel ${b} eingetragen.`));
  if (cooler && cooler.specs.kind !== "Wasser") both(cooler, "height", box, "cooler_max", "Höhe des Kühlers", (a, b) =>
    a <= b ? add("ok", `Kühler passt ins Gehäuse (${a} von ${b} mm).`) : add("error", `Kühler ist ${a} mm hoch, im Gehäuse ist Platz für ${b} mm.`));

  const m2 = drives.filter((d) => /M\.2/.test(d.specs.kind || "")).length;
  const sata = drives.filter((d) => d.specs.kind && !/M\.2|USB/.test(d.specs.kind)).length;
  if (has(board, "m2") && m2 > board.specs.m2) add("error", `${m2} M.2-Laufwerke, aber nur ${board.specs.m2} Steckplätze.`);
  if (has(board, "sata") && sata > board.specs.sata) add("warn", `${sata} SATA-Laufwerke, das Mainboard hat ${board.specs.sata} Anschlüsse. Du brauchst eine Zusatzkarte.`);

  // Grobe Schätzung: 75 W für Mainboard, RAM, Laufwerke und Lüfter
  const consumers = [cpu, ...gpus].filter(Boolean), unknown = consumers.filter((p) => !has(p, "tdp"));
  let power = null;
  if (cpu && !unknown.length) {
    const max = sum(consumers, "tdp") + 75, advised = Math.ceil((max * 1.4) / 50) * 50;
    power = { max, advised };
    if (has(psu, "watt")) {
      if (psu.specs.watt < max) add("error", `Netzteil zu schwach: ${psu.specs.watt} W bei geschätzt ${max} W Verbrauch.`);
      else if (psu.specs.watt < advised) add("warn", `Netzteil ist knapp: ${psu.specs.watt} W. Mit Reserve wären etwa ${advised} W gut.`);
      else add("ok", `Netzteil hat genug Reserve (${psu.specs.watt} W, geschätzter Verbrauch ${max} W).`);
    }
  }
  if (psu && unknown.length) add("info", `Netzteil nicht prüfbar. Es fehlt der Verbrauch bei ${unknown.map((p) => p.name).join(" und ")}.`);
  if (psu && !has(psu, "watt")) add("info", `Netzteil nicht prüfbar. Es fehlt die Leistung bei ${psu.name}.`);
  if (cpu && !gpus.length && cpu.specs.igpu === "nein") add("error", "Kein Bild möglich: Der Prozessor hat keine eigene Grafik und es ist keine Grafikkarte drin.");

  const missing = SLOTS.filter((s) => s.need && !of(s.type).length).map((s) => s.type);
  const order = ["error", "warn", "info", "ok"];
  return { results: out.sort((a, b) => order.indexOf(a.level) - order.indexOf(b.level)), missing, power };
}

// Lesbares Notfallblatt: funktioniert auch, wenn der Server ausgefallen ist.
import { TYPES, AREAS, STATUS, CONDITIONS, PLANS, typesOf } from "../shared/catalog.js";
import { aboDates } from "../shared/abo.js";
import { ipToInt } from "../shared/ip.js";

const day = (s) => (s ? s.slice(0, 10).split("-").reverse().join(".") : "");
const cell = (v) => String(v ?? "").replace(/\|/g, "\\|").replace(/\s*\n\s*/g, " ");
const ASSIGN = { static: "fest", reserved: "reserviert", dhcp: "DHCP" };

export function makeReport(d) {
  const name = (id) => d.items.find((i) => i.id === id)?.name || "";
  const out = ["# HausLab Notfallblatt", "", `Stand: ${day(new Date().toISOString())}`, "", "# IP-Adressen", ""];
  for (const n of d.networks) {
    out.push(`## ${n.name} (${n.cidr})`, "", n.gateway ? `Router: ${n.gateway}` : "", "", "| IP | Gerät | MAC | Anschluss | Vergabe |", "|---|---|---|---|---|");
    const list = d.addresses.filter((a) => a.network_id === n.id).sort((a, b) => (ipToInt(a.ip) ?? Infinity) - (ipToInt(b.ip) ?? Infinity) || 0);
    for (const a of list) out.push(`| ${[a.ip, name(a.item_id) || a.hostname, a.mac, a.label, ASSIGN[a.assign]].map(cell).join(" | ")} |`);
    out.push("");
  }
  for (const [area, title] of Object.entries(AREAS)) {
    const items = d.items.filter((i) => typesOf(area).includes(i.type));
    if (!items.length) continue;
    out.push(`# ${title}`, "");
    for (const i of items) {
      const room = d.rooms.find((r) => r.id === i.room_id), site = d.sites.find((s) => s.id === room?.site_id);
      out.push(`## ${i.name}`, "");
      const facts = [["Art", TYPES[i.type].label], ["Status", STATUS[i.status]], ["Marke / Modell", [i.brand, i.model].filter(Boolean).join(" ")], ["Seriennummer", i.serial], ["Ort", [site?.name, room?.name].filter(Boolean).join(", ")],
        ["Steckt in / läuft auf", name(i.parent_id)], ["Angeschlossen an", [name(i.uplink_id), i.uplink_port].filter(Boolean).join(", ")], ["Adresse im Browser", i.url],
        ...TYPES[i.type].fields.map((x) => [x.label, x.type === "date" ? day(i.type === "software" ? aboDates(i)[x.key] : i.specs[x.key]) : [i.specs[x.key] ?? ""].flat().join(", ") + (x.unit && i.specs[x.key] != null ? ` ${x.unit}` : "")]),
        ["Installiert auf", (i.device_ids || []).map(name).join(", ")], ["Gekauft", [day(i.bought_at), i.shop, i.price != null && `${i.price.toFixed(2).replace(".", ",")} €`].filter(Boolean).join(", ")], ["Garantie bis", day(i.warranty_until)], ["Alte Hardware", i.legacy ? "ja, ohne Rechnung und Garantie" : ""], ["Baujahr ca.", i.year], ["Zustand", CONDITIONS[i.condition]], ["Was damit passiert", PLANS[i.plan]], ["Verliehen an", i.lent_to && `${i.lent_to} seit ${day(i.lent_at)}`], ["Wartung", (d.tasks || []).filter((t) => t.item_id === i.id).map((t) => `${t.name} (zuletzt ${day(t.last_done)})`).join(", ")], ["Notizen", i.notes]];
      for (const [k, v] of facts) if (v) out.push(`- **${k}:** ${String(v).replace(/\s*\n\s*/g, " / ")}`);
      out.push("");
    }
  }
  if (d.docs.length) out.push("# Dokumentation", "");
  for (const x of d.docs) out.push(`## ${x.title}`, "", x.body, "");
  return out.join("\n");
}

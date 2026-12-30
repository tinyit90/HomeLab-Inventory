// Lesbarer Notfall-Export. Enthält bewusst keine Passwörter und Lizenzschlüssel.
async function loadExport(prisma) {
  const [sites, networks, devices, unassigned, guides] = await Promise.all([
    prisma.site.findMany({ include: { rooms: true }, orderBy: { name: "asc" } }),
    prisma.network.findMany({ include: { site: true, addresses: { include: { device: true } } }, orderBy: { name: "asc" } }),
    prisma.device.findMany({ include: { category: true, room: { include: { site: true } }, host: true, uplink: true, addresses: { include: { network: true } }, guides: { select: { title: true } } }, orderBy: { name: "asc" } }),
    prisma.netAddress.count({ where: { deviceId: null } }),
    prisma.guide.findMany({ orderBy: { title: "asc" } }),
  ]);
  return { createdAt: new Date().toISOString(), sites, networks, devices, unassigned, guides };
}

const cell = (v) => String(v ?? "").replace(/\|/g, "\\|").replace(/\s*\n\s*/g, " ");
const ipKey = (ip) => (ip ? ip.split(".").map((p) => p.padStart(3, "0")).join(".") : "~");
const ASSIGN = { static: "fest", reserved: "reserviert", dhcp: "DHCP" };

function toMarkdown(d) {
  const out = [`# HausLab Notfall-Export`, "", `Stand: ${new Date(d.createdAt).toLocaleString("de-DE", { timeZone: process.env.TZ || "Europe/Berlin" })}. Ohne Passwörter und Lizenzschlüssel.`, ""];
  out.push("# Netze und IP-Adressen", "");
  for (const n of d.networks) {
    out.push(`## ${n.name} (${n.cidr})`, "", [n.site && `Wohnung: ${n.site.name}`, n.gateway && `Gateway: ${n.gateway}`, n.dhcpFrom && `DHCP: ${n.dhcpFrom} bis ${n.dhcpTo || "?"}`, n.vlan && `VLAN: ${n.vlan}`].filter(Boolean).join(" · "), "");
    out.push("| IP | Gerät | MAC | Anschluss | Vergabe |", "|---|---|---|---|---|");
    for (const a of [...n.addresses].sort((x, y) => ipKey(x.ip).localeCompare(ipKey(y.ip))))
      out.push(`| ${[a.ip, a.device?.name || a.hostname, a.mac, a.label, ASSIGN[a.assign]].map(cell).join(" | ")} |`);
    out.push("");
  }
  out.push("# Geräte", "");
  for (const x of d.devices) {
    out.push(`## ${x.name}`, "");
    const facts = [["Kategorie", x.category.name], ["Hersteller", x.brand], ["Seriennummer", x.serial], ["Standort", x.room && `${x.room.site.name}, ${x.room.name}`],
      ["Läuft auf", x.host?.name], ["Angeschlossen an", x.uplink && [x.uplink.name, x.uplinkPort].filter(Boolean).join(", ")], ["Oberfläche", x.ip],
      ["Adressen", x.addresses.map((a) => `${a.ip || a.mac} (${a.network.name})`).join(", ")],
      ...Object.entries(x.specs || {}), ...Object.entries(x.fields || {}), ["Anleitungen", x.guides.map((g) => g.title).join(", ")], ["Notizen", x.notes]];
    for (const [k, v] of facts) if (v) out.push(`- **${k}:** ${cell(v).replace(/\\\|/g, "|")}`);
    out.push("");
  }
  out.push("# Anleitungen", "");
  for (const g of d.guides) out.push(`## ${g.title}`, "", g.body, "");
  return out.join("\n");
}

module.exports = { loadExport, toMarkdown };

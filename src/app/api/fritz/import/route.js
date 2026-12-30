import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getMe } from "@/lib/session";
import { normalizeIp, normalizeMac } from "@/lib/ip";
import { compareHosts } from "@/lib/fritz-merge";

export async function POST(req) {
  const me = await getMe();
  if (!me) return NextResponse.json({ error: "Nicht angemeldet." }, { status: 401 });
  if (me.role !== "admin") return NextResponse.json({ error: "Nur Admins." }, { status: 403 });
  const { networkId, hosts } = await req.json();
  const network = await prisma.network.findUnique({ where: { id: networkId || "" } });
  if (!network || !Array.isArray(hosts)) return NextResponse.json({ error: "Ungültige Anfrage." }, { status: 400 });

  const input = hosts.slice(0, 2000).map((h) => ({
    ip: normalizeIp(h.ip), mac: normalizeMac(h.mac), active: !!h.active,
    name: String(h.name || "").slice(0, 200), label: String(h.label || "").slice(0, 50), categoryId: h.categoryId || null,
  })).filter((h) => h.mac);

  try {
    const result = await prisma.$transaction(async (tx) => {
      const addresses = await tx.netAddress.findMany({ where: { networkId }, include: { device: true } });
      // Neu vergleichen statt dem Browser zu vertrauen
      const rows = compareHosts(input, addresses, network.cidr);
      const ok = rows.filter((r) => ["new", "moved", "known"].includes(r.status));
      // Erst alte IPs freigeben, damit getauschte DHCP-Adressen nicht kollidieren
      const ips = ok.map((r) => r.ip).filter(Boolean);
      const moving = ok.filter((r) => r.status === "moved").map((r) => r.addressId);
      const keep = ok.filter((r) => r.status === "known").map((r) => r.addressId);
      await tx.netAddress.updateMany({ where: { networkId, id: { notIn: keep }, OR: [{ id: { in: moving } }, { ip: { in: ips }, assign: "dhcp" }] }, data: { ip: null } });
      let created = 0, updated = 0;
      const seenIps = new Set();
      for (const r of ok) {
        // Alte Einträge der Liste können dieselbe IP noch einmal nennen
        const ip = r.ip && !seenIps.has(r.ip) ? r.ip : null;
        if (ip) seenIps.add(ip);
        const seen = r.active ? { lastSeen: new Date() } : {};
        if (r.addressId) {
          const old = addresses.find((a) => a.id === r.addressId);
          await tx.netAddress.update({ where: { id: r.addressId }, data: { ...(ip ? { ip } : {}), mac: r.mac, hostname: old.hostname || r.name || null, label: old.label || r.label || null, ...seen } });
          updated++;
        } else {
          const device = r.categoryId ? await tx.device.create({ data: { name: r.name || r.mac, categoryId: r.categoryId } }) : null;
          await tx.netAddress.create({ data: { networkId, ip, mac: r.mac, hostname: r.name || null, label: r.label || null, assign: "dhcp", source: "fritz", deviceId: device?.id || null, ...seen } });
          created++;
        }
      }
      return { created, updated, skipped: rows.length - ok.length };
    }, { timeout: 60000 });
    return NextResponse.json({ ok: true, ...result });
  } catch (e) {
    console.error("fritz import", e);
    return NextResponse.json({ error: "Übernehmen fehlgeschlagen. Es wurde nichts geändert." }, { status: 500 });
  }
}

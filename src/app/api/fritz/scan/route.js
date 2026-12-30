import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getMe } from "@/lib/session";
import { isPrivateIp } from "@/lib/ip";
import { fetchHosts, FritzError } from "@/lib/fritz";
import { compareHosts } from "@/lib/fritz-merge";

const fail = (error, status = 400) => NextResponse.json({ error }, { status });

// Zugangsdaten werden nur für diese eine Abfrage benutzt und nicht gespeichert.
export async function POST(req) {
  const me = await getMe();
  if (!me) return fail("Nicht angemeldet.", 401);
  if (me.role !== "admin") return fail("Nur Admins können die FRITZ!Box abfragen.", 403);
  const { host, user, password, networkId } = await req.json();
  const network = await prisma.network.findUnique({ where: { id: networkId || "" } });
  if (!network) return fail("Netz nicht gefunden.", 404);
  if (!isPrivateIp(host)) return fail("Bitte die lokale IP der FRITZ!Box eintragen, z. B. 192.168.178.1.");
  try {
    const hosts = await fetchHosts({ host: host.trim(), user: user || "", password: password || "" });
    const addresses = await prisma.netAddress.findMany({ where: { networkId }, include: { device: true } });
    return NextResponse.json({ hosts: compareHosts(hosts, addresses, network.cidr) });
  } catch (e) {
    if (e instanceof FritzError) return fail(e.message, 502);
    console.error("fritz scan", e);
    return fail("Abfrage fehlgeschlagen.", 500);
  }
}

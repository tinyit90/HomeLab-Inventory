import { inCidr } from "../shared/ip.js";

// Vergleicht gefundene Geräte mit dem Bestand eines Netzes.
// Erkannt wird über die MAC-Adresse, ersatzweise über eine IP ohne hinterlegte MAC.
export function compareHosts(hosts, addresses, cidr) {
  return hosts.map((h) => {
    if (h.ip && !inCidr(h.ip, cidr)) return { ...h, status: "outside" };
    const byMac = addresses.filter((a) => a.mac === h.mac);
    const match = byMac.find((a) => a.ip === h.ip) || byMac[0] || addresses.find((a) => h.ip && a.ip === h.ip && !a.mac);
    const holder = h.ip && addresses.find((a) => a.ip === h.ip && a.id !== match?.id);
    // Eine feste oder reservierte Adresse wird nie stillschweigend überschrieben.
    const blocked = (holder && holder.assign !== "dhcp") || (match && match.ip && h.ip && match.ip !== h.ip && match.assign !== "dhcp");
    if (blocked) return { ...h, status: "conflict", addressId: match?.id, knownIp: match?.ip, holder: holder?.device?.name || holder?.hostname || holder?.mac || null };
    if (!match) return { ...h, status: "new" };
    const status = h.ip && match.ip !== h.ip ? "moved" : "known";
    return { ...h, status, addressId: match.id, knownIp: match.ip, deviceName: match.device?.name || null };
  });
}

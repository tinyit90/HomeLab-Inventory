// IPv4- und MAC-Helfer, von Server und Browser gemeinsam genutzt.
export function ipToInt(ip) {
  const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(String(ip ?? "").trim());
  if (!m) return null;
  const parts = m.slice(1).map(Number);
  if (parts.some((p) => p > 255)) return null;
  return parts.reduce((n, p) => n * 256 + p, 0);
}

export const intToIp = (n) => [24, 16, 8, 0].map((s) => Math.floor(n / 2 ** s) % 256).join(".");

export function normalizeIp(ip) {
  const n = ipToInt(ip);
  return n == null ? null : intToIp(n);
}

export function parseCidr(cidr) {
  const [ip, bits, rest] = String(cidr ?? "").trim().split("/");
  const n = ipToInt(ip);
  if (n == null || rest !== undefined || !/^\d{1,2}$/.test(bits ?? "")) return null;
  const prefix = Number(bits);
  if (prefix < 8 || prefix > 30) return null;
  const size = 2 ** (32 - prefix);
  const start = Math.floor(n / size) * size;
  return { cidr: `${intToIp(start)}/${prefix}`, prefix, size, start, end: start + size - 1, hosts: size - 2 };
}

// Nur nutzbare Adressen, also ohne Netz- und Broadcast-Adresse.
export function inCidr(ip, cidr) {
  const n = ipToInt(ip), net = parseCidr(cidr);
  return n != null && net != null && n > net.start && n < net.end;
}

export function normalizeMac(mac) {
  const hex = String(mac ?? "").replace(/[\s:.-]/g, "").toUpperCase();
  return /^[0-9A-F]{12}$/.test(hex) ? hex.match(/../g).join(":") : null;
}

export function inDhcp(n, network) {
  const from = ipToInt(network.dhcpFrom), to = ipToInt(network.dhcpTo);
  return from != null && to != null && n >= from && n <= to;
}

// Erste freie Adresse; meidet Gateway und den DHCP-Bereich.
export function nextFree(network, addresses) {
  const net = parseCidr(network.cidr);
  if (!net) return null;
  const used = new Set(addresses.filter((a) => a.ip).map((a) => ipToInt(a.ip)));
  if (network.gateway) used.add(ipToInt(network.gateway));
  for (let n = net.start + 1; n < net.end; n++) if (!used.has(n) && !inDhcp(n, network)) return intToIp(n);
  return null;
}

// Heimnetz-Adressen (RFC 1918)
export function isPrivateIp(ip) {
  const n = ipToInt(ip);
  if (n == null) return false;
  return [["10.0.0.0", 8], ["172.16.0.0", 12], ["192.168.0.0", 16]].some(([a, p]) => {
    const s = ipToInt(a);
    return n >= s && n < s + 2 ** (32 - p);
  });
}

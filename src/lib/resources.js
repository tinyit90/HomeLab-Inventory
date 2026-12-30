import { encrypt } from "./crypto.js";
import { parseCidr, normalizeIp, normalizeMac, inCidr } from "./ip.js";

// type -> Prisma-Modellname (auf prisma-Client)
export const MODEL = {
  categories: "category",
  brands: "brand",
  devices: "device",
  licenses: "license",
  filament: "filament",
  nozzles: "nozzle",
  lanCables: "lanCable",
  videoCables: "videoCable",
  serverPw: "serverPassword",
  userPw: "userPassword",
  sites: "site",
  rooms: "room",
  networks: "network",
  addresses: "netAddress",
  guides: "guide",
};

// Schreibrecht: "admin" | "edit" (admin+standard) | "self" (eigene Daten)
export const PERM = {
  categories: "admin",
  brands: "admin",
  serverPw: "admin",
  devices: "edit",
  licenses: "edit",
  filament: "edit",
  nozzles: "edit",
  lanCables: "edit",
  videoCables: "edit",
  userPw: "self",
  sites: "edit",
  rooms: "edit",
  networks: "edit",
  addresses: "edit",
  guides: "edit",
};

export function canWrite(type, role) {
  const p = PERM[type];
  if (!p) return false;
  if (p === "admin") return role === "admin";
  if (p === "edit") return role === "admin" || role === "standard";
  if (p === "self") return true; // jeder eingeloggte Nutzer für eigene Daten
  return false;
}

const num = (v) => {
  if (v === "" || v == null) return null;
  const n = parseFloat(v);
  return Number.isFinite(n) ? n : null;
};

const clean = (v) => (v == null ? "" : String(v)).trim() || null;

// Wandelt das vom Client gesendete Objekt in Prisma-Daten (verschlüsselt Geheimnisse).
export function toData(type, b) {
  switch (type) {
    case "categories":
      return { name: b.name, icon: b.icon || "box", color: b.color || "#ffb454", pc: !!b.pc, custom: Array.isArray(b.custom) ? b.custom : [] };
    case "brands":
      return { name: b.n, color: b.c || "#46d3e6", textColor: b.t || null };
    case "devices":
      return {
        name: b.name, brand: b.brand || null, serial: b.serial || null,
        purchaseDate: b.purchaseDate || null, price: num(b.price),
        warrantyUntil: b.warrantyUntil || null, retailer: b.retailer || null,
        ip: b.ip || null, image: b.image || null,
        specs: b.specs || {}, fields: b.fields || {},
        categoryId: b.categoryId, ownerId: b.owner || null,
        notes: b.notes || null, roomId: b.roomId || null,
        hostId: b.hostId || null, uplinkId: b.uplinkId || null, uplinkPort: b.uplinkPort || null,
      };
    case "licenses":
      return {
        name: b.name, type: b.type || "abo", cost: num(b.cost),
        interval: b.interval || "monthly", renewalDate: b.renewalDate || null,
        cancelPeriod: b.cancelPeriod || null, reminder: !!b.reminder, notes: b.notes || null,
        loginUser: b.loginUser || null, ownerId: b.owner || null,
        // Wer Schlüssel/Passwort nicht sehen darf, überschreibt sie beim Speichern auch nicht.
        ...(b.locked ? {} : { key: b.key || null, loginPass: encrypt(b.loginPass || "") }),
      };
    case "filament":
      return {
        brand: b.brand || null, type: b.type || "PLA", color: b.color || null, colorHex: b.colorHex || null,
        remaining: num(b.remaining), total: num(b.total), retailer: b.retailer || null,
        price: num(b.price), date: b.date || null,
      };
    case "nozzles":
      return { material: b.material, diameter: b.diameter, condition: b.condition, compat: b.compat || null };
    case "lanCables":
      return { type: b.type, length: b.length || null, color: b.color || null, colorHex: b.colorHex || null, status: b.status || "stock", fromPoint: b.from || null, toPoint: b.to || null };
    case "videoCables":
      return { type: b.type, length: b.length || null, color: b.color || null, colorHex: b.colorHex || null, feature: b.feature || null, status: b.status || "stock", fromPoint: b.from || null, toPoint: b.to || null };
    case "serverPw":
      return { name: b.name, host: b.host || null, user: b.user || null, pass: encrypt(b.pass || ""), port: b.port || null, protocol: b.protocol || "SSH", deviceId: b.deviceId || null, notes: b.notes || null };
    case "userPw":
      return { service: b.service, user: b.user || null, pass: encrypt(b.pass || ""), url: b.url || null, notes: b.notes || null };
    case "sites":
      return { name: clean(b.name) };
    case "rooms":
      return { name: clean(b.name), siteId: b.siteId };
    case "networks":
      return {
        name: clean(b.name), cidr: clean(b.cidr), gateway: clean(b.gateway), dhcpFrom: clean(b.dhcpFrom), dhcpTo: clean(b.dhcpTo),
        vlan: num(b.vlan) == null ? null : Math.trunc(num(b.vlan)), notes: b.notes || null, siteId: b.siteId || null,
      };
    case "addresses":
      return {
        ip: clean(b.ip), mac: clean(b.mac), hostname: clean(b.hostname), label: clean(b.label),
        assign: ["static", "reserved", "dhcp"].includes(b.assign) ? b.assign : "dhcp",
        notes: b.notes || null, networkId: b.networkId, deviceId: b.deviceId || null,
      };
    case "guides":
      return { title: clean(b.title), body: b.body || "" };
    default:
      return {};
  }
}

// Prüft und normalisiert die Daten. Gibt eine Fehlermeldung zurück oder null.
export async function validate(type, data, id, prisma) {
  if (type === "devices") {
    if (!clean(data.name)) return "Bitte eine Bezeichnung eintragen.";
    if (id && (data.hostId === id || data.uplinkId === id)) return "Ein Gerät kann nicht mit sich selbst verknüpft werden.";
  }
  if ((type === "sites" || type === "rooms") && !data.name) return "Bitte einen Namen eintragen.";
  if (type === "guides" && !data.title) return "Bitte einen Titel eintragen.";

  if (type === "networks") {
    if (!data.name) return "Bitte einen Namen eintragen.";
    const net = parseCidr(data.cidr);
    if (!net) return "Der Adressbereich ist ungültig. Beispiel: 192.168.178.0/24";
    data.cidr = net.cidr;
    for (const [key, label] of [["gateway", "Gateway"], ["dhcpFrom", "DHCP von"], ["dhcpTo", "DHCP bis"]]) {
      if (!data[key]) continue;
      const ip = normalizeIp(data[key]);
      if (!ip || !inCidr(ip, data.cidr)) return `${label} liegt nicht im Bereich ${data.cidr}.`;
      data[key] = ip;
    }
    if (data.vlan != null && (data.vlan < 1 || data.vlan > 4094)) return "Die VLAN-ID muss zwischen 1 und 4094 liegen.";
    if (id) {
      const used = await prisma.netAddress.findMany({ where: { networkId: id, ip: { not: null } }, select: { ip: true } });
      const outside = used.filter((a) => !inCidr(a.ip, data.cidr));
      if (outside.length) return `${outside.length} eingetragene IP(s) lägen außerhalb des neuen Bereichs, z. B. ${outside[0].ip}.`;
    }
  }

  if (type === "addresses") {
    const net = await prisma.network.findUnique({ where: { id: data.networkId || "" } });
    if (!net) return "Bitte ein Netz auswählen.";
    if (!data.ip && !data.mac) return "Bitte eine IP- oder MAC-Adresse eintragen.";
    if (data.mac) {
      const mac = normalizeMac(data.mac);
      if (!mac) return "Die MAC-Adresse ist ungültig. Beispiel: AA:BB:CC:11:22:33";
      data.mac = mac;
    }
    if (data.ip) {
      const ip = normalizeIp(data.ip);
      if (!ip) return "Die IP-Adresse ist ungültig.";
      if (!inCidr(ip, net.cidr)) return `${ip} gehört nicht zum Netz ${net.name} (${net.cidr}).`;
      data.ip = ip;
      const taken = await prisma.netAddress.findFirst({
        where: { networkId: net.id, ip, NOT: { id: id || "" } }, include: { device: true },
      });
      if (taken) return `${ip} ist schon vergeben: ${taken.device?.name || taken.hostname || taken.mac || "ohne Namen"}.`;
    }
  }
  return null;
}

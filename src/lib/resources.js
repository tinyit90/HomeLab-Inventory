import { encrypt } from "./crypto";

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
      };
    case "licenses":
      return {
        name: b.name, key: b.key || null, type: b.type || "abo", cost: num(b.cost),
        interval: b.interval || "monthly", renewalDate: b.renewalDate || null,
        cancelPeriod: b.cancelPeriod || null, reminder: !!b.reminder, notes: b.notes || null,
        loginUser: b.loginUser || null, loginPass: encrypt(b.loginPass || ""), ownerId: b.owner || null,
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
    default:
      return {};
  }
}

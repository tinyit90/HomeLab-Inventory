import { createClient } from "./db.cjs";

const cache = globalThis;
const connect = () => (cache.hauslabPrisma ??= createClient({ log: ["error", "warn"] }));

// Verbindet erst beim ersten Zugriff, damit der Build ohne Datenbank auskommt.
export const prisma = new Proxy({}, {
  get: (_, key) => {
    const client = connect(), value = client[key];
    return typeof value === "function" ? value.bind(client) : value;
  },
});

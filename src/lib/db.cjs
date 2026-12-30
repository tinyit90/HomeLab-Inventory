// Gemeinsamer Datenbank-Zugang für App und Skripte.
const { PrismaClient } = require("@prisma/client");
const { PrismaPg } = require("@prisma/adapter-pg");

function createClient(options = {}) {
  const url = new URL(process.env.DATABASE_URL);
  const schema = url.searchParams.get("schema") || "public";
  url.searchParams.delete("schema");
  return new PrismaClient({ ...options, adapter: new PrismaPg({ connectionString: url.toString() }, { schema }) });
}

module.exports = { createClient };

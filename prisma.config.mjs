import { defineConfig } from "prisma/config";

try { process.loadEnvFile(".env"); } catch { /* im Container kommen die Werte aus der Umgebung */ }

export default defineConfig({
  schema: "prisma/schema.prisma",
  datasource: { url: process.env.DATABASE_URL ?? "" },
});

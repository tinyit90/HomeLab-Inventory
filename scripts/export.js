// Schreibt den Notfall-Export nach EXPORT_DIR und behält die letzten 14 Tage.
const fs = require("fs");
const path = require("path");
const { createClient } = require("../src/lib/db.cjs");
const { loadExport, toMarkdown } = require("../src/lib/export-md.cjs");

const KEEP = 14;
const dir = process.env.EXPORT_DIR || "/exports";
const prisma = createClient();

async function main() {
  const data = await loadExport(prisma);
  fs.mkdirSync(dir, { recursive: true });
  const day = data.createdAt.slice(0, 10);
  fs.writeFileSync(path.join(dir, `hauslab-${day}.md`), toMarkdown(data));
  fs.writeFileSync(path.join(dir, `hauslab-${day}.json`), JSON.stringify(data, null, 2));
  for (const ext of ["md", "json"]) {
    const old = fs.readdirSync(dir).filter((f) => new RegExp(`^hauslab-\\d{4}-\\d{2}-\\d{2}\\.${ext}$`).test(f)).sort().slice(0, -KEEP);
    for (const f of old) fs.unlinkSync(path.join(dir, f));
  }
  console.log(`Notfall-Export geschrieben: ${dir}/hauslab-${day}.md`);
}
main().catch((e) => { console.error("Notfall-Export fehlgeschlagen:", e.message); process.exitCode = 1; }).finally(() => prisma.$disconnect());

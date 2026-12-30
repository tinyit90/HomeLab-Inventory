// Legt Standard-Kategorien und Marken an (überspringt vorhandene).
const { createClient } = require("../src/lib/db.cjs");
const prisma = createClient();

const CATEGORIES = [
  { name: "Server", icon: "server", color: "#22d3ee", pc: true, custom: ["Festplatten / Slots"] },
  { name: "VMs & Container", icon: "vm", color: "#fb7185", pc: false, custom: ["Typ (VM / LXC / Docker)", "VMID", "CPU / RAM", "Speicher", "Dienste & Ports", "Wichtige Pfade"] },
  { name: "PCs", icon: "pc", color: "#ffb454", pc: true },
  { name: "Drucker", icon: "printer", color: "#4dd0e1", pc: false },
  { name: "Peripherie", icon: "peripherie", color: "#a78bfa", pc: false },
  { name: "TVs / Monitore", icon: "tv", color: "#4ade80", pc: false },
  { name: "Netzwerk", icon: "network", color: "#f472b6", pc: false, custom: ["Rolle (Mesh Master / Repeater / Switch)", "Firmware-Version", "Letzte Sicherung", "SSID"] },
  { name: "Smart Home", icon: "smarthome", color: "#fbbf24", pc: false, custom: ["Funk (WLAN / Zigbee / Matter)", "Zentrale / App", "Batterie & letzter Wechsel"] },
  { name: "Kameras", icon: "camera", color: "#60a5fa", pc: false, custom: ["Plattform / App", "Stromversorgung", "microSD-Karte", "RTSP / ONVIF"] },
  { name: "Smartphones / Tablets", icon: "phone", color: "#34d399", pc: false },
];

const BRANDS = [
  ["LG", "#a50034"], ["Sony", "#000000"], ["Panasonic", "#0b50a0"], ["Samsung", "#1428a0"],
  ["Philips", "#0b5ed7"], ["Sharp", "#c8102e"], ["Grundig", "#1a1a1a"], ["Metz", "#005a9c"],
  ["Hisense", "#00833e"], ["TCL", "#e60012"], ["ASUS", "#00539b"], ["MSI", "#cc0000"],
  ["Gigabyte", "#e95513"], ["ASRock", "#1f1f1f"], ["Corsair", "#ffd000", "#111"], ["Kingston", "#b51e2b"],
  ["Crucial", "#0072ce"], ["Noctua", "#8b5a2b"], ["be quiet!", "#e87722", "#111"], ["Intel", "#0071c5"],
  ["AMD", "#ed1c24"], ["NVIDIA", "#76b900", "#111"], ["AVM (Fritz!)", "#e2001a"], ["Ubiquiti", "#0559c9"],
  ["TP-Link", "#4acbd6", "#111"], ["Netgear", "#54565a"], ["Cisco", "#1ba0d7"], ["Synology", "#1c1c1c"],
  ["Philips Hue", "#0a3d62"], ["Shelly", "#ff6900", "#111"], ["HP", "#0096d6"], ["Canon", "#cc0000"],
  ["Brother", "#0b4ea2"], ["Epson", "#003da5"], ["Bambu Lab", "#00ae42"], ["Prusa", "#fa6831", "#111"],
  ["Creality", "#0b2f5e"], ["Anycubic", "#0aa1e0"], ["Apple", "#1a1a1a"], ["Google", "#4285f4"],
  ["Xiaomi", "#ff6900", "#111"], ["OnePlus", "#eb0028"], ["Motorola", "#5c92fa"], ["Zyxel", "#00a3e0"], ["LSC Smart Connect", "#1f6fb2"], ["Dell", "#0076ce"], ["Raspberry Pi", "#c51a4a"],
];

async function main() {
  const catCount = await prisma.category.count();
  if (catCount === 0) {
    for (const c of CATEGORIES) await prisma.category.create({ data: c });
    console.log(`✔ ${CATEGORIES.length} Kategorien angelegt.`);
  } else {
    console.log("· Kategorien existieren bereits – übersprungen.");
  }

  for (const [name, color, textColor] of BRANDS) {
    await prisma.brand.upsert({
      where: { name },
      update: {},
      create: { name, color, textColor: textColor || null },
    });
  }
  console.log(`✔ ${BRANDS.length} Marken sichergestellt.`);
}

main().then(() => prisma.$disconnect()).catch((e) => { console.error(e); prisma.$disconnect(); process.exit(1); });

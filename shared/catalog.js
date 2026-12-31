// Alle Arten von Einträgen mit ihren Feldern. Formulare, Detailseiten und die
// Prüfung auf dem Server lesen diese Liste: neue Art oder neues Feld = nur hier ergänzen.
const f = (key, label, type = "text", extra = {}) => ({ key, label, type, ...extra });
const num = (key, label, unit) => f(key, label, "number", { unit });
const pick = (key, label, options, extra) => f(key, label, "select", { options, ...extra });
const hint = (key, label, suggestions, extra) => f(key, label, "text", { suggestions, ...extra });

const SOCKETS = ["AM4", "AM5", "LGA1150", "LGA1151", "LGA1200", "LGA1700", "LGA1851", "LGA2011-3", "sTR5"];
const RAM = ["DDR3", "DDR4", "DDR5"];
const BOARD_SIZES = ["Mini-ITX", "Micro-ATX", "ATX", "E-ATX"];

export const STATUS = { aktiv: "In Benutzung", lager: "Im Lager", geplant: "Geplant", wunsch: "Gewünscht", defekt: "Defekt", verkauft: "Verkauft / weg" };

// Für alte Hardware ohne Rechnung und Garantie
export const CONDITIONS = { ok: "Funktioniert", teils: "Funktioniert teilweise", unbekannt: "Nicht getestet", kaputt: "Kaputt" };
export const PLANS = { behalten: "Behalten", ersatzteile: "Für Ersatzteile", verkaufen: "Verkaufen", verschenken: "Verschenken", entsorgen: "Entsorgen" };

export const AREAS = {
  geraete: "Geräte",
  werkstatt: "PC-Werkstatt",
  druck3d: "3D-Druck",
  netzwerk: "Netzwerk",
  software: "Software",
  lager: "Lager",
};

export const TYPES = {
  // Geräte
  handy: { area: "geraete", label: "Handy", plural: "Handys", icon: "Smartphone", fields: [num("storage", "Speicher", "GB"), f("os", "System"), f("number", "Telefonnummer / Karte")] },
  tablet: { area: "geraete", label: "Tablet", plural: "Tablets", icon: "Tablet", fields: [num("size", "Diagonale", "Zoll"), num("storage", "Speicher", "GB"), f("os", "System")] },
  laptop: { area: "geraete", label: "Laptop", plural: "Laptops", icon: "Laptop", fields: [f("cpu", "Prozessor"), f("ram", "Arbeitsspeicher"), f("gpu", "Grafik"), f("storage", "Speicher"), num("size", "Diagonale", "Zoll"), f("os", "Betriebssystem")] },
  monitor: { area: "geraete", label: "Monitor", plural: "Monitore", icon: "Monitor", fields: [num("size", "Diagonale", "Zoll"), hint("resolution", "Auflösung", ["1920 × 1080", "2560 × 1440", "3440 × 1440", "3840 × 2160"]), num("hz", "Bildrate", "Hz"), hint("panel", "Panel", ["IPS", "VA", "TN", "OLED"]), f("ports", "Anschlüsse")] },
  tv: { area: "geraete", label: "Fernseher", plural: "Fernseher", icon: "Tv", fields: [num("size", "Diagonale", "Zoll"), hint("resolution", "Auflösung", ["Full HD", "4K", "8K"]), hint("panel", "Panel", ["LED", "QLED", "OLED"]), f("os", "System")] },
  player: { area: "geraete", label: "DVD-/Blu-ray-Player", plural: "DVD- & Blu-ray-Player", icon: "Disc3", fields: [pick("format", "Spielt ab", ["DVD", "Blu-ray", "4K Ultra HD Blu-ray"]), f("ports", "Anschlüsse")] },
  peripherie: { area: "geraete", label: "Peripherie", plural: "Peripherie", icon: "Mouse", fields: [hint("what", "Was ist es?", ["Tastatur", "Maus", "Headset", "Webcam", "Mikrofon", "Lautsprecher", "USB-Hub", "Controller"]), hint("connection", "Verbindung", ["USB", "Funk", "Bluetooth", "Klinke"]), f("battery", "Akku / Batterie")] },
  drucker: { area: "geraete", label: "Drucker", plural: "Drucker", icon: "Printer", fields: [pick("tech", "Technik", ["Tinte", "Laser", "Etiketten"]), f("ink", "Patronen / Toner")] },
  kamera: { area: "geraete", label: "Kamera", plural: "Kameras", icon: "Cctv", fields: [f("platform", "App / Plattform"), hint("power", "Strom", ["Netzteil", "Akku", "Solar", "PoE"]), num("sd", "microSD-Karte", "GB"), hint("local", "RTSP / ONVIF", ["ja", "nein"])] },
  smarthome: { area: "geraete", label: "Smart Home", plural: "Smart Home", icon: "Lightbulb", fields: [hint("radio", "Funk", ["WLAN", "Zigbee", "Thread", "Matter", "DECT"]), f("hub", "Zentrale / App"), f("battery", "Batterie")] },
  geraet: { area: "geraete", label: "Sonstiges Gerät", plural: "Sonstige Geräte", icon: "Package", fields: [] },

  // PC-Werkstatt
  pc: { area: "werkstatt", label: "PC", plural: "PCs", icon: "PcCase", build: true, fields: [f("purpose", "Wofür?"), f("os", "Betriebssystem")] },
  cpu: { area: "werkstatt", part: true, label: "Prozessor", plural: "Prozessoren", icon: "Cpu", fields: [hint("socket", "Sockel", SOCKETS), num("tdp", "Max. Verbrauch", "W"), num("cores", "Kerne"), pick("igpu", "Eigene Grafik", ["ja", "nein"])] },
  board: { area: "werkstatt", part: true, label: "Mainboard", plural: "Mainboards", icon: "CircuitBoard", fields: [hint("socket", "Sockel", SOCKETS), pick("ram_type", "RAM-Typ", RAM), pick("form", "Größe", BOARD_SIZES), num("ram_slots", "RAM-Steckplätze"), num("ram_max", "Max. RAM", "GB"), num("m2", "M.2-Steckplätze"), num("sata", "SATA-Anschlüsse"), f("chipset", "Chipsatz"), f("bios", "BIOS-Version")] },
  ram: { area: "werkstatt", part: true, label: "Arbeitsspeicher", plural: "Arbeitsspeicher", icon: "MemoryStick", fields: [pick("ram_type", "Typ", RAM), num("size", "Gesamtgröße", "GB"), num("modules", "Anzahl Riegel"), num("mhz", "Takt", "MT/s"), pick("module_form", "Bauform", ["DIMM", "SO-DIMM"])] },
  gpu: { area: "werkstatt", part: true, label: "Grafikkarte", plural: "Grafikkarten", icon: "Gpu", fields: [num("vram", "Grafikspeicher", "GB"), num("tdp", "Max. Verbrauch", "W"), num("length", "Länge", "mm"), f("power", "Stromanschluss")] },
  drive: { area: "werkstatt", part: true, label: "Laufwerk", plural: "Laufwerke", icon: "HardDrive", fields: [pick("place", "Bauart", ["intern", "extern"]), pick("kind", "Art", ["NVMe-SSD (M.2)", "SATA-SSD (M.2)", "SATA-SSD", "Festplatte (HDD)", "DVD-Laufwerk", "Blu-ray-Laufwerk", "USB-Stick"]), num("size", "Kapazität", "GB"), f("health", "Zustand"), f("content", "Was ist drauf?")] },
  psu: { area: "werkstatt", part: true, label: "Netzteil", plural: "Netzteile", icon: "PlugZap", fields: [num("watt", "Leistung", "W"), hint("rating", "Effizienz", ["80+ Bronze", "80+ Gold", "80+ Platinum", "80+ Titanium"]), pick("modular", "Modular", ["ja", "teilweise", "nein"])] },
  cooler: { area: "werkstatt", part: true, label: "CPU-Kühler", plural: "CPU-Kühler", icon: "Fan", fields: [pick("kind", "Art", ["Luft", "Wasser"]), f("sockets", "Passt auf Sockel (mit Komma)"), num("height", "Höhe", "mm")] },
  case: { area: "werkstatt", part: true, label: "Gehäuse", plural: "Gehäuse", icon: "Server", fields: [f("boards", "Passende Mainboards", "multi", { options: BOARD_SIZES }), num("gpu_max", "Max. GPU-Länge", "mm"), num("cooler_max", "Max. Kühlerhöhe", "mm")] },
  extra: { area: "werkstatt", part: true, label: "Weiteres Teil", plural: "Weitere Teile", icon: "Puzzle", fields: [hint("what", "Was ist es?", ["Gehäuselüfter", "Netzwerkkarte", "Soundkarte", "WLAN-Karte", "RAID-Controller"])] },

  // 3D-Druck
  drucker3d: { area: "druck3d", label: "3D-Drucker", plural: "3D-Drucker", icon: "Box", fields: [f("volume", "Bauraum"), num("nozzle", "Aktuelle Düse", "mm"), f("firmware", "Firmware"), f("mods", "Umbauten")] },
  filament: { area: "druck3d", stock: true, label: "Filament", plural: "Filament", icon: "Spool", fields: [hint("material", "Material", ["PLA", "PLA+", "PETG", "ABS", "ASA", "TPU"]), f("color", "Farbe"), num("total", "Volle Rolle", "g"), num("left", "Noch drauf", "g"), num("temp", "Drucktemperatur", "°C")] },
  duese: { area: "druck3d", stock: true, label: "Düse (Nozzle)", plural: "Düsen (Nozzles)", icon: "Pipette", fields: [num("diameter", "Durchmesser", "mm"), hint("material", "Material", ["Messing", "Stahl gehärtet", "Edelstahl", "Wolframkarbid"]), hint("flow", "Durchfluss", ["Standard", "High Flow"]), num("count", "Anzahl", "Stück")] },
  platte: { area: "druck3d", stock: true, label: "Druckplatte", plural: "Druckplatten", icon: "Layers", fields: [hint("surface", "Oberfläche", ["PEI strukturiert", "PEI glatt", "Glas", "Carbon-Optik"]), f("size", "Größe"), f("good_for", "Gut für Material"), num("count", "Anzahl", "Stück")] },
  modul: { area: "druck3d", stock: true, label: "Wechselmodul", plural: "Wechselmodule", icon: "Scissors", fields: [hint("kind", "Art", ["Schneidmodul (Cutting Module)", "Lasermodul", "Stiftmodul", "Werkzeugkopf", "Hotend"]), f("contents", "Was ist dabei?"), f("consumables", "Verschleißteile (z. B. Klingen)")] },
  werkzeug3d: { area: "druck3d", stock: true, label: "Werkzeug", plural: "Werkzeuge", icon: "Hammer", fields: [hint("what", "Was ist es?", ["Spachtel", "Seitenschneider", "Entgrater", "Messschieber", "Düsenreiniger", "Inbusschlüssel", "Pinzette"]), num("count", "Anzahl", "Stück")] },
  zubehoer3d: { area: "druck3d", stock: true, label: "Zubehör", plural: "Zubehör", icon: "Package", fields: [hint("what", "Was ist es?", ["Filamenttrockner", "Materialwechsler", "Trockenmittel", "Klebestift", "Schmierfett", "Gehäuse", "Leere Spule"]), num("count", "Anzahl", "Stück")] },

  // Netzwerk
  fritz: { area: "netzwerk", label: "FRITZ!Box / Repeater", plural: "FRITZ!Boxen & Repeater", icon: "Router", fields: [pick("role", "Rolle", ["Router / Mesh Master", "Mesh Repeater (LAN)", "Mesh Repeater (WLAN)", "IP-Client", "Ersatzgerät"]), f("os", "FRITZ!OS"), f("ssid", "WLAN-Name"), f("saved", "Letzte Sicherung", "date")] },
  switch: { area: "netzwerk", label: "Switch", plural: "Switches", icon: "EthernetPort", fields: [num("ports", "Ports"), pick("poe", "PoE", ["ja", "nein"]), hint("speed", "Tempo", ["100 Mbit/s", "1 Gbit/s", "2,5 Gbit/s", "10 Gbit/s"]), f("firmware", "Firmware")] },
  server: { area: "netzwerk", label: "Server / Proxmox", plural: "Server & Proxmox", icon: "Server", build: true, fields: [f("os", "System"), f("purpose", "Wofür?"), f("cluster", "Cluster / Node")] },
  vm: { area: "netzwerk", label: "VM / Container", plural: "VMs & Container", icon: "Boxes", fields: [pick("kind", "Art", ["VM", "LXC", "Docker"]), f("vmid", "VMID"), pick("state", "Zustand", ["läuft", "gestoppt"]), f("os", "System"), num("cores", "Kerne"), num("ram", "RAM", "GB"), num("disk", "Speicher", "GB"), f("services", "Dienste & Ports"), f("paths", "Wichtige Pfade")] },

  // Software
  software: { area: "software", label: "Programm", plural: "Programme", icon: "AppWindow", fields: [f("version", "Version"), pick("license", "Lizenz", ["Kostenlos", "Kauf", "Abo"]), f("expires", "Läuft ab / verlängert sich", "date"), f("cancel_by", "Kündigen bis", "date"), pick("cancelled", "Schon gekündigt?", ["ja", "nein"]), pick("interval", "Zahlung", ["einmalig", "monatlich", "vierteljährlich", "jährlich"]), num("seats", "Geräte erlaubt"), f("key_ref", "Schlüssel liegt in", "text", { placeholder: "z. B. Password Depot → Office" }), f("account", "Konto / E-Mail"), f("winget", "winget-ID", "text", { copy: true })] },

  // Lager
  kabel: { area: "lager", stock: true, label: "Kabel", plural: "Kabel", icon: "Cable", fields: [hint("kind", "Art", ["LAN Cat 6", "LAN Cat 6a", "LAN Cat 7", "HDMI", "DisplayPort", "USB-C", "USB-A", "SATA", "Strom"]), num("length", "Länge", "m"), f("color", "Farbe"), num("count", "Anzahl", "Stück"), f("from", "Von"), f("to", "Nach")] },
  ersatz: { area: "lager", stock: true, label: "Ersatzteil / Zubehör", plural: "Ersatzteile & Zubehör", icon: "Wrench", fields: [num("count", "Anzahl", "Stück"), f("fits", "Passt zu")] },
};

// Plätze in einem selbstgebauten PC, in Einbau-Reihenfolge
export const SLOTS = [
  { type: "cpu", need: true }, { type: "board", need: true }, { type: "ram", need: true, many: true }, { type: "gpu", many: true },
  { type: "drive", need: true, many: true }, { type: "psu", need: true }, { type: "cooler", need: true }, { type: "case", need: true }, { type: "extra", many: true },
];

export const FILE_KINDS = { rechnung: "Rechnung", handbuch: "Handbuch", foto: "Foto", sonstiges: "Sonstiges" };
// Selbst angelegte Kategorien (Einstellungen) kommen zur Laufzeit in dieselbe Liste.
export const CUSTOM_AREAS = ["geraete", "druck3d", "netzwerk", "lager"];
export function registerTypes(list) {
  for (const k of Object.keys(TYPES)) if (TYPES[k].custom) delete TYPES[k];
  for (const t of list) TYPES[t.id] = { area: t.area, label: t.label, plural: t.plural, icon: t.icon, fields: t.fields, custom: true, ...(["lager", "druck3d"].includes(t.area) ? { stock: true } : {}) };
}
export const typesOf = (area) => Object.keys(TYPES).filter((t) => TYPES[t].area === area);

export function summary(item) {
  const s = item.specs || {};
  return (TYPES[item.type]?.fields || []).filter((x) => x.type !== "date" && !(x.type === "number" && !x.unit) && !["ja", "nein"].includes(s[x.key]) && s[x.key] != null && s[x.key] !== "" && !(Array.isArray(s[x.key]) && !s[x.key].length))
    .slice(0, 3).map((x) => (x.type === "number" ? `${String(s[x.key]).replace(".", ",")}${" " + x.unit}` : [s[x.key]].flat().join(", "))).join(" · ");
}

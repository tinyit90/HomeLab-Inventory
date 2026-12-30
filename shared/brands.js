// Vorgeschlagene Markenfarben. Eigene Farben aus den Einstellungen gehen vor.
const KNOWN = { amd: "#ed1c24", intel: "#0068b5", nvidia: "#76b900", asus: "#00539b", msi: "#e4002b", gigabyte: "#f26522", asrock: "#0081c6", corsair: "#d6b400", kingston: "#c8102e", samsung: "#1428a0", "western digital": "#005195", seagate: "#6ebe49", crucial: "#0072ce", "be quiet!": "#f28c00", noctua: "#7a4a35", avm: "#d2001f", zyxel: "#00a3e0", bambu: "#00ae42", "bambu lab": "#00ae42", prusa: "#fa6831", creality: "#2b6cb0", apple: "#6e6e73", google: "#4285f4", microsoft: "#00a4ef", lg: "#a50034", sony: "#444c56", dell: "#0076ce", hp: "#0096d6", lenovo: "#e2231a", acer: "#83b81a", logitech: "#00b8a9", brother: "#0d2ea0", canon: "#cc0000", epson: "#003399", philips: "#0b5ed7", "raspberry pi": "#c51a4a" };
const SPARE = ["#c2410c", "#0f766e", "#7c3aed", "#be185d", "#1d4ed8", "#4d7c0f", "#b45309", "#0e7490"];

export function brandColor(name, own = []) {
  const k = String(name).trim().toLowerCase(), hit = own.find((b) => b.name.toLowerCase() === k);
  return hit?.color || KNOWN[k] || SPARE[[...k].reduce((n, c) => (n * 31 + c.codePointAt(0)) >>> 0, 7) % SPARE.length];
}

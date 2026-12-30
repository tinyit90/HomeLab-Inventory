// Termine und Kosten von Abos
const MONTHS = { monatlich: 1, vierteljährlich: 3, jährlich: 12 };
const isoToday = () => new Date().toLocaleDateString("sv-SE");

export function addMonths(date, n) {
  const [y, m, d] = date.split("-").map(Number);
  const last = new Date(Date.UTC(y, m - 1 + n + 1, 0)).getUTCDate();
  return new Date(Date.UTC(y, m - 1 + n, Math.min(d, last))).toISOString().slice(0, 10);
}

// Laufende Abos verlängern sich von selbst: vergangene Termine rücken auf den nächsten Zeitraum.
export function aboDates(item, today = isoToday()) {
  const s = item.specs, step = MONTHS[s.interval], expires = s.expires || null, cancel = s.cancel_by || null;
  if (s.license !== "Abo" || !step || s.cancelled === "ja") return { expires, cancel_by: cancel };
  const base = expires || cancel;
  let n = 0;
  while (base && addMonths(base, n) < today && n < 1200) n += step;
  return { expires: expires && addMonths(expires, n), cancel_by: cancel && addMonths(cancel, n) };
}

// Kosten pro Monat; null = keine laufenden Kosten
export function monthlyCost(item, today = isoToday()) {
  const s = item.specs, step = MONTHS[s.interval];
  if (item.type !== "software" || s.license !== "Abo" || !step || item.price == null || ["verkauft", "wunsch"].includes(item.status)) return null;
  if (s.cancelled === "ja" && s.expires && s.expires < today) return null;
  return item.price / step;
}

// Stromverbrauch pro Jahr aus Leistung, Laufzeit und Standby
export function yearlyKwh(i) {
  if (i.power_w == null && i.standby_w == null) return null;
  const on = Math.min(24, i.power_h ?? 0);
  return ((i.power_w || 0) * on + (i.standby_w || 0) * (24 - on)) * 365 / 1000;
}
export const usesPower = (i) => yearlyKwh(i) != null && !["verkauft", "wunsch", "geplant", "defekt", "lager"].includes(i.status);

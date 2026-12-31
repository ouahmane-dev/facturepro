export const r2 = (n) => Math.round((+n + Number.EPSILON) * 100) / 100;

export const lineHT = (l) => r2((+l.qty || 0) * (+l.price || 0) * (1 - (+l.remise || 0) / 100));

export const lineRemise = (l) => r2((+l.qty || 0) * (+l.price || 0) * ((+l.remise || 0) / 100));

export function computeTotals(lines = [], tvaEnabled = true, tvaRate = 20) {
  const brut = r2(lines.reduce((s, l) => s + (+l.qty || 0) * (+l.price || 0), 0));
  const remise = r2(lines.reduce((s, l) => s + lineRemise(l), 0));
  const ht = r2(brut - remise);
  const tva = tvaEnabled ? r2(ht * ((+tvaRate || 0) / 100)) : 0;
  return { brut, remise, ht, tva, ttc: r2(ht + tva) };
}
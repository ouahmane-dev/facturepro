import { monthLabel } from './format';
import { lineHT } from './totals';

export const REASON_LABELS = {
  reception: 'Réception fournisseur',
  vente: 'Vente',
  retour_client: 'Retour client',
  retour_fournisseur: 'Retour fournisseur',
  casse: 'Casse / perte',
  inventaire: 'Inventaire',
  autre: 'Autre',
};

export const TYPE_META = {
  entree: { label: 'Entrée', tone: 'success' },
  sortie: { label: 'Sortie', tone: 'info' },
  ajustement: { label: 'Ajustement', tone: 'neutral' },
};

export const STOCK_STATUS = {
  rupture: { label: 'Rupture', tone: 'danger' },
  bas: { label: 'Stock bas', tone: 'warning' },
  ok: { label: 'OK', tone: 'success' },
};

export const ABC_TONES = { A: 'success', B: 'info', C: 'neutral', '—': 'neutral' };

export const inRange = (iso, from, to) => Boolean(iso) && iso >= from && iso <= to;

export const monthKeysBetween = (from, to) => {
  const keys = [];
  const d = new Date(`${from.slice(0, 7)}-01T00:00:00`);
  const end = to.slice(0, 7);
  for (let guard = 0; guard < 24; guard++) {
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    keys.push(key);
    if (key >= end) break;
    d.setMonth(d.getMonth() + 1);
  }
  return keys;
};

export const monthLabels = (keys) => keys.map((k) => `${monthLabel(k)} ${k.slice(2, 4)}`);

const matchesProduct = (p, f) => {
  if (!p) return f.category === 'all' && f.supplierId === 'all' && f.warehouseId === 'all';
  return (f.category === 'all' || p.category === f.category)
    && (f.supplierId === 'all' || p.supplierId === f.supplierId)
    && (f.warehouseId === 'all' || p.warehouseId === f.warehouseId);
};

export const signedQty = (m) => (m.type === 'entree' ? m.qty : m.type === 'sortie' ? -m.qty : m.qty);

/* ---------- Ventes (factures + avoirs déduits) ---------- */
export function buildSales(resolved, catalog, keys, f) {
  const byMonth = Object.fromEntries(keys.map((k) => [k, { count: 0, ht: 0, tva: 0, ttc: 0, paid: 0, margin: 0 }]));
  const prodMap = new Map();
  const clientMap = new Map();
  const catMap = new Map();
  const counted = new Set();
  const lines = [];
  const totals = { ht: 0, tva: 0, ttc: 0, paid: 0, margin: 0, qty: 0, invoices: 0 };

  resolved
    .filter((i) => (i.type === 'facture' || i.type === 'avoir') && i.rawStatus !== 'brouillon'
      && inRange(i.date, f.from, f.to)
      && (f.clientId === 'all' || i.clientId === f.clientId))
    .forEach((i) => {
      const sign = i.type === 'avoir' ? -1 : 1;
      const key = i.date.slice(0, 7);
      let touched = false;
      i.lines.forEach((l) => {
        const p = catalog.find((x) => x.label === l.label) || null;
        if (!matchesProduct(p, f)) return;
        touched = true;
        const qty = (+l.qty || 0) * sign;
        const ht = lineHT(l) * sign;
        const tva = i.tvaEnabled ? ht * ((+i.tvaRate || 0) / 100) : 0;
        const cost = qty * (p?.purchasePrice || 0);
        const margin = ht - cost;
        const paid = i.rawStatus === 'payee';
        const category = p?.category || 'Autres';
        lines.push({ id: `${i.id}-${l.id}`, number: i.number, date: i.date, client: i.client, label: l.label, product: p, qty, ht, margin });

        if (byMonth[key]) {
          byMonth[key].ht += ht; byMonth[key].tva += tva; byMonth[key].ttc += ht + tva;
          byMonth[key].margin += margin;
          if (paid) byMonth[key].paid += ht + tva;
        }
        const pk = l.label;
        const pr = prodMap.get(pk) || { id: p?.sku || pk, sku: p?.sku || '—', label: l.label, category, unit: p?.unit || 'pcs', qty: 0, ht: 0, margin: 0 };
        pr.qty += qty; pr.ht += ht; pr.margin += margin;
        prodMap.set(pk, pr);

        const cr = clientMap.get(i.clientId) || { id: i.clientId, name: i.client.name, city: i.client.city || '—', count: 0, ttc: 0, paid: 0 };
        cr.ttc += ht + tva; if (paid) cr.paid += ht + tva;
        clientMap.set(i.clientId, cr);

        catMap.set(category, (catMap.get(category) || 0) + ht);
        totals.ht += ht; totals.tva += tva; totals.ttc += ht + tva; totals.margin += margin; totals.qty += qty;
        if (paid) totals.paid += ht + tva;
      });
      if (touched && !counted.has(i.id)) {
        counted.add(i.id);
        totals.invoices += 1;
        if (byMonth[key]) byMonth[key].count += 1;
        const cr = clientMap.get(i.clientId);
        if (cr) cr.count += 1;
      }
    });

  return {
    lines,
    byMonth,
    byProduct: [...prodMap.values()].sort((a, b) => b.ht - a.ht),
    byClient: [...clientMap.values()].sort((a, b) => b.ttc - a.ttc),
    byCategory: [...catMap.entries()].map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value),
    totals,
  };
}

/* ---------- Achats (réceptions fournisseurs) ---------- */
export function buildPurchases(movements, catalog, suppliers, keys, f) {
  const byMonth = Object.fromEntries(keys.map((k) => [k, 0]));
  const supMap = new Map();
  const receipts = [];
  const totals = { count: 0, units: 0, amount: 0 };

  movements
    .filter((m) => m.type === 'entree' && m.reason === 'reception' && inRange(m.date, f.from, f.to)
      && (f.supplierId === 'all' || m.supplierId === f.supplierId)
      && (f.warehouseId === 'all' || m.warehouseId === f.warehouseId))
    .forEach((m) => {
      const p = catalog.find((x) => x.id === m.productId) || null;
      if (f.category !== 'all' && p?.category !== f.category) return;
      const sup = suppliers.find((s) => s.id === m.supplierId);
      const unitCost = m.unitCost ?? p?.purchasePrice ?? 0;
      const amount = m.qty * unitCost;
      const row = { id: m.id, date: m.date, ref: m.ref || '—', supplier: sup?.name || '—', supplierId: m.supplierId, city: sup?.city || '—', label: p?.label || m.productId, sku: p?.sku || '—', qty: m.qty, unitCost, amount };
      receipts.push(row);
      const key = m.date.slice(0, 7);
      if (byMonth[key] !== undefined) byMonth[key] += amount;
      const sr = supMap.get(m.supplierId) || { id: m.supplierId, name: sup?.name || '—', city: sup?.city || '—', count: 0, units: 0, amount: 0, refs: new Set() };
      sr.count += 1; sr.units += m.qty; sr.amount += amount; sr.refs.add(m.productId);
      supMap.set(m.supplierId, sr);
      totals.count += 1; totals.units += m.qty; totals.amount += amount;
    });

  return {
    receipts: receipts.sort((a, b) => b.date.localeCompare(a.date)),
    byMonth,
    bySupplier: [...supMap.values()].map((s) => ({ ...s, refs: s.refs.size })).sort((a, b) => b.amount - a.amount),
    totals,
  };
}

/* ---------- Stock (état actuel + ABC sur la période) ---------- */
export function buildStock(catalog, sales, monthsCount, f) {
  const soldByLabel = Object.fromEntries(sales.byProduct.map((p) => [p.label, p.qty]));
  const rows = catalog.filter((p) => matchesProduct(p, f)).map((p) => {
    const sold = Math.max(0, soldByLabel[p.label] || 0);
    const costValue = p.stock * (p.purchasePrice || 0);
    const saleValue = p.stock * (p.price || 0);
    const status = p.stock <= 0 ? 'rupture' : p.stock <= p.minStock ? 'bas' : 'ok';
    const avgMonthly = monthsCount > 0 ? sold / monthsCount : 0;
    return {
      id: p.id, sku: p.sku, label: p.label, category: p.category, unit: p.unit || 'pcs',
      stock: p.stock, minStock: p.minStock, status, costValue, saleValue,
      marginPct: p.price > 0 ? ((p.price - (p.purchasePrice || 0)) / p.price) * 100 : 0,
      sold, coverage: avgMonthly > 0 ? p.stock / avgMonthly : null,
      consumption: sold * (p.purchasePrice || 0), abc: '—',
    };
  });

  const totalConso = rows.reduce((s, r) => s + r.consumption, 0);
  if (totalConso > 0) {
    let cum = 0;
    [...rows].sort((a, b) => b.consumption - a.consumption).forEach((r) => {
      cum += r.consumption;
      const pct = (cum / totalConso) * 100;
      r.abc = r.consumption === 0 ? 'C' : pct <= 80 ? 'A' : pct <= 95 ? 'B' : 'C';
    });
  }

  const catMap = new Map();
  rows.forEach((r) => catMap.set(r.category, (catMap.get(r.category) || 0) + r.costValue));

  return {
    rows,
    byCategory: [...catMap.entries()].map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value),
    alerts: rows.filter((r) => r.status !== 'ok').sort((a, b) => (a.status === 'rupture' ? -1 : 1) - (b.status === 'rupture' ? -1 : 1)),
    totals: {
      refs: rows.length,
      units: rows.reduce((s, r) => s + r.stock, 0),
      costValue: rows.reduce((s, r) => s + r.costValue, 0),
      saleValue: rows.reduce((s, r) => s + r.saleValue, 0),
      potentialMargin: rows.reduce((s, r) => s + r.saleValue - r.costValue, 0),
      alerts: rows.filter((r) => r.status !== 'ok').length,
      ruptures: rows.filter((r) => r.status === 'rupture').length,
    },
  };
}

/* ---------- Mouvements ---------- */
export function buildMovements(movements, catalog, suppliers, warehouses, keys, f) {
  const byMonth = Object.fromEntries(keys.map((k) => [k, { in: 0, out: 0 }]));
  const totals = { in: 0, out: 0, count: 0 };
  const needle = (f.q || '').trim().toLowerCase();

  const rows = movements
    .filter((m) => inRange(m.date, f.from, f.to)
      && (f.type === 'all' || m.type === f.type)
      && (f.reason === 'all' || m.reason === f.reason)
      && (f.warehouseId === 'all' || m.warehouseId === f.warehouseId))
    .map((m) => {
      const p = catalog.find((x) => x.id === m.productId) || null;
      const sup = suppliers.find((s) => s.id === (m.supplierId || p?.supplierId));
      const wh = warehouses.find((w) => w.id === m.warehouseId);
      return { ...m, product: p, label: p?.label || m.productId, sku: p?.sku || '—', category: p?.category || 'Autres', supplierName: sup?.name || '—', warehouseName: wh?.name || m.warehouseId, signed: signedQty(m) };
    })
    .filter((m) => (f.category === 'all' || m.category === f.category)
      && (f.supplierId === 'all' || (m.supplierId || m.product?.supplierId) === f.supplierId)
      && (!needle || `${m.number} ${m.ref || ''} ${m.label} ${m.sku} ${m.supplierName}`.toLowerCase().includes(needle)));

  rows.forEach((m) => {
    const key = m.date.slice(0, 7);
    if (byMonth[key]) {
      if (m.type === 'entree') byMonth[key].in += m.qty;
      if (m.type === 'sortie') byMonth[key].out += m.qty;
    }
    if (m.type === 'entree') totals.in += m.qty;
    if (m.type === 'sortie') totals.out += m.qty;
    totals.count += 1;
  });

  return { rows, byMonth, totals };
}
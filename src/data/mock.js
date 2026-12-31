import { uid, toISO, todayISO, addDaysISO } from '../utils/format';

const monthsAgo = (n, day = 10) => {
  const d = new Date();
  d.setDate(1);
  d.setMonth(d.getMonth() - n);
  d.setDate(Math.min(day, 28));
  return toISO(d);
};

export const DEFAULT_SETTINGS = {
  issuer: {
    name: 'MOUAHMANE',
    owner: 'Mustapha OUAHMANE',
    activity: 'Négoce & distribution — informatique, bureautique, mobilier',
    address: 'Wahat Sidi Brahim, Marrakech 40000 — Maroc',
    email: 'contact@mouahmane.com',
    phone: '+212 715 705 220',
    website: 'mouahmane.com',
    ice: '002145879000063',
    if: '41789654',
    rc: '3291245',
  },
  tvaEnabled: true,
  tvaRate: 20,
  currency: 'MAD',
  prefix: { facture: 'FAC', devis: 'DEV', proforma: 'PRO', bl: 'BL', avoir: 'AV', bc: 'BC', br: 'BR' },
  terms: 30,
  notes: 'Vos remarques...',
  stock: {
    allowNegative: false,
    valuation: 'CMUP',
    defaultWarehouseId: 'w1',
    alertOn: 'min',
  },
};

export function buildWarehouses() {
  return [
    { id: 'w1', name: 'Dépôt principal', address: 'Wahat Sidi Brahim, Marrakech', isDefault: true },
    { id: 'w2', name: 'Showroom / Magasin', address: 'Guéliz, Marrakech', isDefault: false },
  ];
}

export function buildSuppliers() {
  return [
    { id: 'f1', name: 'Atlas Tech Distribution', contact: 'Rachid El Fassi', email: 'commandes@atlastech.ma', phone: '+212 522 44 18 90', city: 'Casablanca', address: '14, Bd Moulay Slimane, Aïn Sebaâ', ice: '001845962000041', if: '40369852', rc: '81245', terms: 30 },
    { id: 'f2', name: 'Medina Bureautique', contact: 'Hanane Alaoui', email: 'ventes@medinaburo.ma', phone: '+212 524 43 27 61', city: 'Marrakech', address: '22, Av. Hassan II, Guéliz', ice: '002314785000028', if: '41258963', rc: '76312', terms: 15 },
    { id: 'f3', name: 'Sahara Print Supplies', contact: 'Mohamed Laghdaf', email: 'contact@saharaprint.ma', phone: '+212 528 23 45 09', city: 'Agadir', address: 'Quartier industriel Tassila', ice: '002758419000057', if: '42369741', rc: '93451', terms: 30 },
    { id: 'f4', name: 'MobiliPro Maroc', contact: 'Sofia Bennis', email: 'pro@mobilipro.ma', phone: '+212 537 70 52 34', city: 'Rabat', address: 'Zone industrielle Takaddoum', ice: '001963258000036', if: '40852963', rc: '85623', terms: 45 },
  ];
}

export function buildCatalog() {
  const p = (id, sku, label, category, unit, purchasePrice, price, stock, minStock, supplierId, location) => ({
    id, sku, label, category, unit, purchasePrice, price, stock, minStock,
    supplierId, warehouseId: 'w1', location, tvaRate: 20,
  });
  return [
    p('p1', 'INF-0001', 'Ordinateur portable 15,6" — i5 / 8 Go / 512 Go', 'Informatique', 'pcs', 4200, 5490, 10, 5, 'f1', 'A1-01'),
    p('p2', 'INF-0002', 'Écran LED 24" Full HD', 'Informatique', 'pcs', 950, 1290, 15, 6, 'f1', 'A1-02'),
    p('p3', 'PER-0001', 'Pack clavier + souris sans fil', 'Périphériques', 'pcs', 140, 219, 40, 15, 'f2', 'A2-01'),
    p('p4', 'PER-0002', 'Souris optique USB', 'Périphériques', 'pcs', 35, 59, 60, 20, 'f2', 'A2-02'),
    p('p5', 'IMP-0001', 'Imprimante laser multifonction', 'Impression', 'pcs', 1450, 1990, 8, 3, 'f1', 'B1-01'),
    p('p6', 'IMP-0002', 'Toner noir compatible', 'Impression', 'pcs', 180, 290, 8, 10, 'f3', 'B1-02'),
    p('p7', 'CON-0001', 'Ramette papier A4 80 g — carton de 5', 'Consommables', 'carton', 155, 210, 50, 20, 'f2', 'C1-01'),
    p('p8', 'CON-0002', 'Stylo bille bleu — boîte de 50', 'Consommables', 'boîte', 60, 95, 30, 10, 'f2', 'C1-02'),
    p('p9', 'MOB-0001', 'Chaise de bureau ergonomique', 'Mobilier', 'pcs', 650, 990, 12, 4, 'f4', 'D1-01'),
    p('p10', 'MOB-0002', 'Bureau 120×60 avec caisson', 'Mobilier', 'pcs', 850, 1250, 6, 3, 'f4', 'D1-02'),
    p('p11', 'RES-0001', 'Switch 8 ports gigabit', 'Réseau', 'pcs', 220, 349, 6, 4, 'f1', 'E1-01'),
    p('p12', 'RES-0002', 'Câble RJ45 Cat6 — 3 m', 'Réseau', 'pcs', 12, 25, 100, 30, 'f2', 'E1-02'),
    p('p13', 'INF-0003', 'Vidéoprojecteur Full HD', 'Informatique', 'pcs', 2800, 3790, 2, 2, 'f1', 'A1-03'),
  ];
}

export function buildTemplates() {
  const byId = Object.fromEntries(buildCatalog().map((p) => [p.id, p]));
  const L = (p, qty, remise = 0) => ({ id: uid(), label: p.label, qty, price: p.price, remise });
  return [
    {
      id: 't1', name: 'Pack poste de travail', type: 'devis', tvaEnabled: true, tvaRate: 20,
      lines: [L(byId.p1, 1), L(byId.p2, 1), L(byId.p3, 1)],
      notes: 'Devis valable 30 jours. Installation et configuration incluses.'
    },
    {
      id: 't2', name: 'Réassort consommables trimestriel', type: 'facture', tvaEnabled: true, tvaRate: 20,
      lines: [L(byId.p7, 10), L(byId.p8, 2), L(byId.p6, 3)],
      notes: DEFAULT_SETTINGS.notes
    },
    {
      id: 't3', name: 'Lot mobilier — bureau équipé', type: 'devis', tvaEnabled: true, tvaRate: 20,
      lines: [L(byId.p10, 1), L(byId.p9, 1)],
      notes: 'Livraison et montage inclus. Acompte de 40 % à la commande.'
    },
  ];
}

export function buildSeed() {
  const catalog = buildCatalog();
  const byId = Object.fromEntries(catalog.map((p) => [p.id, p]));

  const clients = [
    { id: 'c1', name: 'Cabinet Idrissi & Associés', contact: 'Khadija Idrissi', email: 'contact@cabinet-idrissi.ma', phone: '+212 524 44 82 10', city: 'Marrakech', address: '3, Av. Mohammed VI, Hivernage', ice: '001547896000047', if: '40217856', rc: '78451' },
    { id: 'c2', name: 'École privée Al Kawtar', contact: 'Youssef El Amrani', email: 'direction@alkawtar.ma', phone: '+212 524 31 07 45', city: 'Marrakech', address: 'Route de Casablanca, km 4', ice: '001987452000031', if: '40987123', rc: '84512' },
    { id: 'c3', name: 'Clinique Al Amal', contact: 'Nadia Chraibi', email: 'achats@cliniquealamal.ma', phone: '+212 524 30 12 60', city: 'Marrakech', address: '18, Rue Ibn Aicha, Guéliz', ice: '002314578000019', if: '41256398', rc: '90231' },
    { id: 'c4', name: 'NourTech', contact: 'Omar Berrada', email: 'omar@nourtech.ma', phone: '+212 522 47 89 10', city: 'Casablanca', address: '27, Bd Anfa, Maârif', ice: '001758963000052', if: '40568912', rc: '75634' },
    { id: 'c5', name: 'Zellige Export SARL', contact: 'Fatima Zahra Idrissi', email: 'fz@zellige-export.ma', phone: '+212 524 33 90 21', city: 'Marrakech', address: 'Zone industrielle Sidi Ghanem', ice: '002456123000078', if: '41789650', rc: '95127' },
    { id: 'c6', name: 'Hôtel Menara Palace', contact: 'Karim Tazi', email: 'achats@menarapalace.ma', phone: '+212 524 44 66 88', city: 'Marrakech', address: 'Av. Mohammed VI, km 3', ice: '002687459000064', if: '42135798', rc: '98456' },
  ];

  const L = (p, qty, remise = 0) => ({ id: uid(), label: p.label, qty, price: p.price, remise });
  const LP = (p, qty) => ({ id: uid(), label: p.label, qty, price: p.purchasePrice, remise: 0 });
  const seq = { facture: 0, devis: 0, proforma: 0, bl: 0, avoir: 0, bc: 0, br: 0 };
  const inv = (type, partyId, date, terms, status, lines, extra = {}) => {
    seq[type] += 1;
    const prefix = DEFAULT_SETTINGS.prefix[type];
    const purchase = type === 'bc' || type === 'br';
    return {
      id: uid(),
      number: `${prefix}-${date.slice(0, 4)}-${String(seq[type]).padStart(4, '0')}`,
      type,
      ...(purchase ? { supplierId: partyId } : { clientId: partyId }),
      date,
      dueDate: addDaysISO(date, terms),
      status, tvaEnabled: true, tvaRate: 20, lines,
      notes: DEFAULT_SETTINGS.notes,
      ...extra,
    };
  };

  const packFormation = [L(byId.p1, 5, 10), L(byId.p2, 5), L(byId.p3, 5), L(byId.p13, 2)];
  const venteZellige = inv('facture', 'c5', monthsAgo(0, 2), 45, 'envoyee', packFormation,
    { sentAt: monthsAgo(0, 3) });
  const devisConverti = inv('devis', 'c5', monthsAgo(1, 8), 30, 'envoyee',
    [L(byId.p1, 5, 10), L(byId.p2, 5), L(byId.p3, 5), L(byId.p13, 2)],
    { sentAt: monthsAgo(1, 9), convertedToId: venteZellige.id });
  venteZellige.sourceDevisId = devisConverti.id;
  venteZellige.sourceDocId = devisConverti.id;

  const venteMobilier = inv('facture', 'c4', monthsAgo(4, 12), 30, 'payee',
    [L(byId.p9, 4), L(byId.p10, 2, 5)],
    { sentAt: monthsAgo(4, 13), paidAt: monthsAgo(3, 2), paymentMethod: 'Chèque' });

  const invoices = [
    inv('facture', 'c1', monthsAgo(5, 6), 30, 'payee',
      [L(byId.p1, 2), L(byId.p5, 1), L(byId.p7, 5)],
      { sentAt: monthsAgo(5, 7), paidAt: monthsAgo(4, 20), paymentMethod: 'Virement bancaire' }),
    venteMobilier,
    inv('facture', 'c6', monthsAgo(3, 9), 15, 'payee',
      [L(byId.p7, 10), L(byId.p8, 4), L(byId.p6, 3)],
      { sentAt: monthsAgo(3, 10), paidAt: monthsAgo(3, 22), paymentMethod: 'Espèces' }),
    inv('facture', 'c2', monthsAgo(2, 6), 30, 'envoyee',
      [L(byId.p1, 3), L(byId.p2, 3), L(byId.p3, 3)],
      { sentAt: monthsAgo(2, 7), remindedAt: addDaysISO(todayISO(), -3), reminderCount: 1 }),
    inv('facture', 'c3', monthsAgo(2, 20), 15, 'envoyee',
      [L(byId.p5, 1), L(byId.p6, 2), L(byId.p12, 10)],
      { sentAt: monthsAgo(2, 21), snoozedUntil: addDaysISO(todayISO(), 2) }),
    inv('facture', 'c6', monthsAgo(2, 26), 30, 'payee',
      [L(byId.p11, 2), L(byId.p12, 20)],
      { sentAt: monthsAgo(2, 27), paidAt: monthsAgo(1, 10), paymentMethod: 'CMI en ligne' }),
    devisConverti,
    venteZellige,
    inv('facture', 'c1', monthsAgo(0, 5), 30, 'envoyee',
      [L(byId.p7, 8), L(byId.p8, 2), L(byId.p4, 6)],
      { sentAt: monthsAgo(0, 6) }),
    inv('facture', 'c4', monthsAgo(0, 10), 30, 'brouillon',
      [L(byId.p9, 2), L(byId.p10, 2)]),
    inv('devis', 'c2', monthsAgo(0, 15), 30, 'brouillon',
      [L(byId.p1, 10), L(byId.p5, 2), L(byId.p11, 4)]),
  ];

  /* ---------- Nouveaux types de documents ---------- */
  const proforma = inv('proforma', 'c2', monthsAgo(0, 12), 30, 'envoyee',
    [L(byId.p1, 10), L(byId.p5, 2)],
    { sentAt: monthsAgo(0, 13), notes: 'Proforma valable 30 jours — paiement à la commande.' });

  const blVente = inv('bl', 'c5', monthsAgo(0, 3), 0, 'livree',
    packFormation.map((l) => ({ ...l, id: uid() })),
    { sourceDocId: venteZellige.id, deliveredAt: monthsAgo(0, 4), notes: 'Livraison sur site — matériel installé et testé.' });

  const avoirMobilier = inv('avoir', 'c4', monthsAgo(2, 4), 0, 'applique',
    [L(byId.p9, 1)],
    {
      sourceDocId: venteMobilier.id, validatedAt: monthsAgo(2, 5), appliedAt: monthsAgo(2, 8),
      notes: 'Avoir pour retour chaise — vérin défectueux, échangée sous garantie.'
    });

  const bcAtlas = inv('bc', 'f1', monthsAgo(1, 10), 15, 'confirmee',
    [LP(byId.p1, 5), LP(byId.p2, 10)],
    { confirmedAt: monthsAgo(1, 11), notes: 'Livraison attendue sous 15 jours. Paiement à 30 jours.' });

  const bcSahara = inv('bc', 'f3', monthsAgo(0, 6), 10, 'confirmee',
    [LP(byId.p6, 10)],
    { confirmedAt: monthsAgo(0, 7) });

  const bcMobili = inv('bc', 'f4', monthsAgo(0, 14), 20, 'brouillon',
    [LP(byId.p9, 4), LP(byId.p10, 2)]);

  const brAtlas = inv('br', 'f1', monthsAgo(0, 8), 0, 'receptionne',
    [LP(byId.p1, 5), LP(byId.p2, 10)],
    { sourceDocId: bcAtlas.id, receivedAt: monthsAgo(0, 8), notes: 'Réception conforme — contrôle qualité validé.' });

  invoices.push(proforma, blVente, avoirMobilier, bcAtlas, bcSahara, bcMobili, brAtlas);

  /* ---------- Mouvements de stock ---------- */
  const movements = [];
  const mvt = (productId, type, qty, reason, date, extra = {}) => {
    movements.push({ id: uid(), productId, warehouseId: 'w1', type, qty, reason, date, ...extra });
  };

  mvt('p1', 'entree', 5, 'reception', monthsAgo(5, 3), { ref: 'BL-AT-2501', supplierId: 'f1', unitCost: byId.p1.purchasePrice });
  mvt('p2', 'entree', 10, 'reception', monthsAgo(5, 3), { ref: 'BL-AT-2501', supplierId: 'f1', unitCost: byId.p2.purchasePrice });
  mvt('p5', 'entree', 4, 'reception', monthsAgo(5, 3), { ref: 'BL-AT-2501', supplierId: 'f1', unitCost: byId.p5.purchasePrice });
  mvt('p7', 'entree', 40, 'reception', monthsAgo(4, 6), { ref: 'BL-MB-1187', supplierId: 'f2', unitCost: byId.p7.purchasePrice });
  mvt('p3', 'entree', 20, 'reception', monthsAgo(4, 6), { ref: 'BL-MB-1187', supplierId: 'f2', unitCost: byId.p3.purchasePrice });
  mvt('p4', 'entree', 40, 'reception', monthsAgo(4, 6), { ref: 'BL-MB-1187', supplierId: 'f2', unitCost: byId.p4.purchasePrice });
  mvt('p9', 'entree', 6, 'reception', monthsAgo(3, 5), { ref: 'BL-MP-0742', supplierId: 'f4', unitCost: byId.p9.purchasePrice });
  mvt('p10', 'entree', 4, 'reception', monthsAgo(3, 5), { ref: 'BL-MP-0742', supplierId: 'f4', unitCost: byId.p10.purchasePrice });
  mvt('p6', 'entree', 5, 'reception', monthsAgo(2, 8), { ref: 'BL-SP-0912', supplierId: 'f3', unitCost: byId.p6.purchasePrice });
  mvt('p12', 'entree', 50, 'reception', monthsAgo(2, 8), { ref: 'BL-MB-1204', supplierId: 'f2', unitCost: byId.p12.purchasePrice });
  mvt('p7', 'entree', 30, 'reception', monthsAgo(0, 4), { ref: 'BL-MB-1266', supplierId: 'f2', unitCost: byId.p7.purchasePrice });

  invoices
    .filter((i) => i.type === 'facture' && i.status !== 'brouillon')
    .forEach((i) => {
      i.lines.forEach((l) => {
        const p = catalog.find((x) => x.label === l.label);
        if (p) mvt(p.id, 'sortie', l.qty, 'vente', i.date, { ref: i.number, clientId: i.clientId });
      });
    });

  mvt('p9', 'entree', 1, 'retour_client', monthsAgo(2, 2), { ref: venteMobilier.number, note: 'Chaise retournée — vérin défectueux, échangée sous garantie' });
  mvt('p6', 'sortie', 2, 'retour_fournisseur', monthsAgo(2, 12), { ref: 'BL-SP-0912', supplierId: 'f3', note: 'Toners défectueux retournés au fournisseur' });
  mvt('p8', 'ajustement', -1, 'casse', monthsAgo(1, 25), { note: 'Boîte endommagée en manutention' });
  mvt('p12', 'ajustement', -2, 'inventaire', monthsAgo(1, 25), { note: 'Écart négatif — inventaire tournant' });
  mvt('p4', 'ajustement', 3, 'inventaire', monthsAgo(1, 25), { note: 'Écart positif — comptage' });

  movements.sort((a, b) => a.date.localeCompare(b.date));
  const running = Object.fromEntries(catalog.map((p) => [p.id, p.stock]));
  movements.forEach((m, idx) => {
    const delta = m.type === 'entree' ? m.qty : m.type === 'sortie' ? -m.qty : m.qty;
    running[m.productId] += delta;
    m.stockAfter = running[m.productId];
    m.number = `MVT-${m.date.slice(0, 4)}-${String(idx + 1).padStart(4, '0')}`;
  });
  catalog.forEach((p) => { p.stock = running[p.id]; });

  return {
    clients, invoices,
    settings: DEFAULT_SETTINGS,
    catalog,
    templates: buildTemplates(),
    suppliers: buildSuppliers(),
    warehouses: buildWarehouses(),
    movements,
    trash: [],
  };
}
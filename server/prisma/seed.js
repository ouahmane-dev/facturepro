import { PrismaClient } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import bcrypt from 'bcryptjs';
import 'dotenv/config';

const prisma = new PrismaClient();
const uid = () => randomUUID();
const pad = (n) => String(n).padStart(2, '0');
const toISO = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const today = () => toISO(new Date());
const addDays = (isoDate, n) => { const d = new Date(`${isoDate}T00:00:00`); d.setDate(d.getDate() + n); return toISO(d); };
const monthsAgo = (n, day = 10) => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - n); d.setDate(Math.min(day, 28)); return toISO(d); };
const D = (isoDate) => new Date(`${isoDate}T00:00:00`);
const ago = (days) => new Date(Date.now() - days * 86400000);

const SETTINGS = {
    issuer: {
        name: 'MOUAHMANE', owner: 'Mustapha OUAHMANE',
        activity: 'Négoce & distribution — informatique, bureautique, mobilier',
        address: 'Wahat Sidi Brahim, Marrakech 40000 — Maroc',
        email: 'contact@mouahmane.com', phone: '+212 715 705 220', website: 'mouahmane.com',
        ice: '002145879000063', if: '41789654', rc: '3291245',
    },
    tvaEnabled: true, tvaRate: 20, currency: 'MAD',
    prefix: { facture: 'FAC', devis: 'DEV', proforma: 'PRO', bl: 'BL', avoir: 'AV', bc: 'BC', br: 'BR' },
    terms: 30,
    notes: 'Vos remarques...',
    stock: { allowNegative: false, valuation: 'CMUP', defaultWarehouseId: 'w1', alertOn: 'min' },
};

const MODULES = ['dashboard', 'devis', 'proforma', 'invoices', 'delivery', 'creditnotes', 'purchases', 'payments', 'reminders', 'clients', 'suppliers', 'catalog', 'templates', 'reports', 'tax', 'accounting', 'trash', 'backups', 'settings', 'users', 'roles', 'audit'];
const FULL = ['view', 'create', 'edit', 'delete', 'manage', 'send', 'restore', 'purge'];
const PERMS = {
    admin: Object.fromEntries(MODULES.map((m) => [m, FULL])),
    staff: {
        dashboard: ['view'], devis: ['view', 'create', 'edit'], proforma: ['view', 'create', 'edit'],
        invoices: ['view', 'create', 'edit'], delivery: ['view', 'create', 'edit', 'manage'],
        creditnotes: ['view'], purchases: ['view'], payments: ['view'], reminders: ['view'],
        clients: ['view', 'create', 'edit'], suppliers: ['view'], catalog: ['view', 'edit'],
        templates: ['view', 'edit'], trash: ['view', 'restore'],
    },
    comptable: {
        dashboard: ['view'], devis: ['view'], proforma: ['view'], invoices: ['view'], delivery: ['view'],
        creditnotes: ['view', 'create', 'edit', 'manage'], purchases: ['view', 'create', 'edit', 'manage'],
        payments: ['view', 'manage'], reminders: ['view', 'send'], clients: ['view'], suppliers: ['view'],
        catalog: ['view'], templates: ['view'], reports: ['view'], tax: ['view'], accounting: ['view'],
    },
};
PERMS.admin.roles = ['view'];

const WAREHOUSES = [
    { id: 'w1', name: 'Dépôt principal', address: 'Wahat Sidi Brahim, Marrakech', isDefault: true },
    { id: 'w2', name: 'Showroom / Magasin', address: 'Guéliz, Marrakech', isDefault: false },
];

const SUPPLIERS = [
    { id: 'f1', name: 'Atlas Tech Distribution', contact: 'Rachid El Fassi', email: 'commandes@atlastech.ma', phone: '+212 522 44 18 90', city: 'Casablanca', address: '14, Bd Moulay Slimane, Aïn Sebaâ', ice: '001845962000041', taxId: '40369852', rc: '81245', terms: 30 },
    { id: 'f2', name: 'Medina Bureautique', contact: 'Hanane Alaoui', email: 'ventes@medinaburo.ma', phone: '+212 524 43 27 61', city: 'Marrakech', address: '22, Av. Hassan II, Guéliz', ice: '002314785000028', taxId: '41258963', rc: '76312', terms: 15 },
    { id: 'f3', name: 'Sahara Print Supplies', contact: 'Mohamed Laghdaf', email: 'contact@saharaprint.ma', phone: '+212 528 23 45 09', city: 'Agadir', address: 'Quartier industriel Tassila', ice: '002758419000057', taxId: '42369741', rc: '93451', terms: 30 },
    { id: 'f4', name: 'MobiliPro Maroc', contact: 'Sofia Bennis', email: 'pro@mobilipro.ma', phone: '+212 537 70 52 34', city: 'Rabat', address: 'Zone industrielle Takaddoum', ice: '001963258000036', taxId: '40852963', rc: '85623', terms: 45 },
];

const CLIENTS = [
    { id: 'c1', name: 'Cabinet Idrissi & Associés', contact: 'Khadija Idrissi', email: 'contact@cabinet-idrissi.ma', phone: '+212 524 44 82 10', city: 'Marrakech', address: '3, Av. Mohammed VI, Hivernage', ice: '001547896000047', taxId: '40217856', rc: '78451' },
    { id: 'c2', name: 'École privée Al Kawtar', contact: 'Youssef El Amrani', email: 'direction@alkawtar.ma', phone: '+212 524 31 07 45', city: 'Marrakech', address: 'Route de Casablanca, km 4', ice: '001987452000031', taxId: '40987123', rc: '84512' },
    { id: 'c3', name: 'Clinique Al Amal', contact: 'Nadia Chraibi', email: 'achats@cliniquealamal.ma', phone: '+212 524 30 12 60', city: 'Marrakech', address: '18, Rue Ibn Aicha, Guéliz', ice: '002314578000019', taxId: '41256398', rc: '90231' },
    { id: 'c4', name: 'NourTech', contact: 'Omar Berrada', email: 'omar@nourtech.ma', phone: '+212 522 47 89 10', city: 'Casablanca', address: '27, Bd Anfa, Maârif', ice: '001758963000052', taxId: '40568912', rc: '75634' },
    { id: 'c5', name: 'Zellige Export SARL', contact: 'Fatima Zahra Idrissi', email: 'fz@zellige-export.ma', phone: '+212 524 33 90 21', city: 'Marrakech', address: 'Zone industrielle Sidi Ghanem', ice: '002456123000078', taxId: '41789650', rc: '95127' },
    { id: 'c6', name: 'Hôtel Menara Palace', contact: 'Karim Tazi', email: 'achats@menarapalace.ma', phone: '+212 524 44 66 88', city: 'Marrakech', address: 'Av. Mohammed VI, km 3', ice: '002687459000064', taxId: '42135798', rc: '98456' },
];

const P = (id, sku, label, category, unit, purchasePrice, price, stock, minStock, supplierId, location) =>
    ({ id, sku, label, category, unit, purchasePrice, price, stock, minStock, supplierId, warehouseId: 'w1', location, tvaRate: 20 });

const PRODUCTS = [
    P('p1', 'INF-0001', 'Ordinateur portable 15,6" — i5 / 8 Go / 512 Go', 'Informatique', 'pcs', 4200, 5490, 10, 5, 'f1', 'A1-01'),
    P('p2', 'INF-0002', 'Écran LED 24" Full HD', 'Informatique', 'pcs', 950, 1290, 15, 6, 'f1', 'A1-02'),
    P('p3', 'PER-0001', 'Pack clavier + souris sans fil', 'Périphériques', 'pcs', 140, 219, 40, 15, 'f2', 'A2-01'),
    P('p4', 'PER-0002', 'Souris optique USB', 'Périphériques', 'pcs', 35, 59, 60, 20, 'f2', 'A2-02'),
    P('p5', 'IMP-0001', 'Imprimante laser multifonction', 'Impression', 'pcs', 1450, 1990, 8, 3, 'f1', 'B1-01'),
    P('p6', 'IMP-0002', 'Toner noir compatible', 'Impression', 'pcs', 180, 290, 8, 10, 'f3', 'B1-02'),
    P('p7', 'CON-0001', 'Ramette papier A4 80 g — carton de 5', 'Consommables', 'carton', 155, 210, 50, 20, 'f2', 'C1-01'),
    P('p8', 'CON-0002', 'Stylo bille bleu — boîte de 50', 'Consommables', 'boîte', 60, 95, 30, 10, 'f2', 'C1-02'),
    P('p9', 'MOB-0001', 'Chaise de bureau ergonomique', 'Mobilier', 'pcs', 650, 990, 12, 4, 'f4', 'D1-01'),
    P('p10', 'MOB-0002', 'Bureau 120×60 avec caisson', 'Mobilier', 'pcs', 850, 1250, 6, 3, 'f4', 'D1-02'),
    P('p11', 'RES-0001', 'Switch 8 ports gigabit', 'Réseau', 'pcs', 220, 349, 6, 4, 'f1', 'E1-01'),
    P('p12', 'RES-0002', 'Câble RJ45 Cat6 — 3 m', 'Réseau', 'pcs', 12, 25, 100, 30, 'f2', 'E1-02'),
    P('p13', 'INF-0003', 'Vidéoprojecteur Full HD', 'Informatique', 'pcs', 2800, 3790, 2, 2, 'f1', 'A1-03'),
];
const byId = Object.fromEntries(PRODUCTS.map((p) => [p.id, p]));
const L = (p, qty, remise = 0) => ({ id: uid(), label: p.label, qty, price: p.price, remise });
const LP = (p, qty) => ({ id: uid(), label: p.label, qty, price: p.purchasePrice, remise: 0 });

async function main() {
    console.log('Nettoyage…');
    await prisma.$transaction([
        prisma.documentLine.deleteMany({}), prisma.payment.deleteMany({}), prisma.document.deleteMany({}),
        prisma.stockMovement.deleteMany({}), prisma.product.deleteMany({}), prisma.client.deleteMany({}),
        prisma.supplier.deleteMany({}), prisma.warehouse.deleteMany({}), prisma.template.deleteMany({}),
        prisma.numberSequence.deleteMany({}), prisma.rolePermission.deleteMany({}),
        prisma.auditLog.deleteMany({}), prisma.user.deleteMany({}), prisma.setting.deleteMany({}),
    ]);

    await prisma.setting.create({ data: { key: 'app', value: SETTINGS } });
    for (const w of WAREHOUSES) await prisma.warehouse.create({ data: w });
    for (const s of SUPPLIERS) await prisma.supplier.create({ data: s });
    for (const c of CLIENTS) await prisma.client.create({ data: c });
    for (const [i, p] of PRODUCTS.entries()) await prisma.product.create({ data: { ...p, sortOrder: i } });

    for (const [role, mods] of Object.entries(PERMS)) {
        for (const [mod, actions] of Object.entries(mods)) {
            await prisma.rolePermission.create({ data: { id: uid(), role, module: mod, actions } });
        }
    }

    const adminEmail = (process.env.SEED_ADMIN_EMAIL || 'mustapha@mouahmane.com').toLowerCase();
    const adminPassword = process.env.SEED_ADMIN_PASSWORD || 'ChangeMe!2026';
    const users = [
        { id: 'u1', name: 'Mustapha OUAHMANE', email: adminEmail, role: 'superadmin', title: 'Développeur · Fondateur', phone: '+212 715 705 220', status: 'actif', createdAt: ago(210), lastLogin: ago(0) },
        { id: 'u2', name: 'Salma Bennani', email: 'admin@mouahmane.com', role: 'admin', title: 'Responsable administrative', phone: '+212 XX XX XX XX', status: 'actif', createdAt: ago(160), lastLogin: ago(1) },
        { id: 'u3', name: 'Youssef El Amrani', email: 'staff@mouahmane.com', role: 'staff', title: 'Magasinier · Ventes', phone: '+212 XX XX XX XX', status: 'actif', createdAt: ago(120), lastLogin: ago(2) },
        { id: 'u4', name: 'Nadia Chraibi', email: 'comptable@mouahmane.com', role: 'comptable', title: 'Aide-comptable', phone: '+212 XX XX XX XX', status: 'actif', createdAt: ago(95), lastLogin: ago(3) },
        { id: 'u5', name: 'Karim Tazi', email: 'karim@mouahmane.com', role: 'staff', title: 'Livreur (saisonnier)', phone: '+212 XX XX XX XX', status: 'suspendu', createdAt: ago(70), lastLogin: ago(28) },
    ];
    for (const u of users) {
        await prisma.user.create({ data: { ...u, passwordHash: await bcrypt.hash(u.id === 'u1' ? adminPassword : 'Equipe!2026', 12) } });
    }

    const seq = {};
    const docs = [];
    const mk = (type, party, date, terms, status, lines, extra = {}) => {
        seq[type] = (seq[type] || 0) + 1;
        const purchase = type === 'bc' || type === 'br';
        docs.push({
            id: uid(), number: `${SETTINGS.prefix[type]}-${date.slice(0, 4)}-${String(seq[type]).padStart(4, '0')}`,
            type, status, date: D(date), dueDate: D(addDays(date, terms)),
            tvaEnabled: true, tvaRate: 20, notes: SETTINGS.notes,
            clientId: purchase ? null : party, supplierId: purchase ? party : null,
            lines, ...extra,
        });
        return docs[docs.length - 1];
    };

    const pack = [L(byId.p1, 5, 10), L(byId.p2, 5), L(byId.p3, 5), L(byId.p13, 2)];
    const venteZellige = mk('facture', 'c5', monthsAgo(0, 2), 45, 'envoyee', pack, { sentAt: D(monthsAgo(0, 3)) });
    const devisConverti = mk('devis', 'c5', monthsAgo(1, 8), 30, 'converti',
        [L(byId.p1, 5, 10), L(byId.p2, 5), L(byId.p3, 5), L(byId.p13, 2)],
        { sentAt: D(monthsAgo(1, 9)), acceptedAt: D(monthsAgo(1, 20)), convertedToId: venteZellige.id });
    venteZellige.sourceDocId = devisConverti.id;

    const venteMobilier = mk('facture', 'c4', monthsAgo(4, 12), 30, 'payee',
        [L(byId.p9, 4), L(byId.p10, 2, 5)],
        { sentAt: D(monthsAgo(4, 13)), paidAt: D(monthsAgo(3, 2)), paymentMethod: 'Chèque' });

    mk('facture', 'c1', monthsAgo(5, 6), 30, 'payee', [L(byId.p1, 2), L(byId.p5, 1), L(byId.p7, 5)],
        { sentAt: D(monthsAgo(5, 7)), paidAt: D(monthsAgo(4, 20)), paymentMethod: 'Virement bancaire' });
    mk('facture', 'c6', monthsAgo(3, 9), 15, 'payee', [L(byId.p7, 10), L(byId.p8, 4), L(byId.p6, 3)],
        { sentAt: D(monthsAgo(3, 10)), paidAt: D(monthsAgo(3, 22)), paymentMethod: 'Espèces' });
    mk('facture', 'c2', monthsAgo(2, 6), 30, 'envoyee', [L(byId.p1, 3), L(byId.p2, 3), L(byId.p3, 3)],
        { sentAt: D(monthsAgo(2, 7)), remindedAt: D(addDays(today(), -3)), reminderCount: 1 });
    mk('facture', 'c3', monthsAgo(2, 20), 15, 'envoyee', [L(byId.p5, 1), L(byId.p6, 2), L(byId.p12, 10)],
        { sentAt: D(monthsAgo(2, 21)), snoozedUntil: D(addDays(today(), 2)) });
    mk('facture', 'c6', monthsAgo(2, 26), 30, 'payee', [L(byId.p11, 2), L(byId.p12, 20)],
        { sentAt: D(monthsAgo(2, 27)), paidAt: D(monthsAgo(1, 10)), paymentMethod: 'CMI en ligne' });
    mk('facture', 'c1', monthsAgo(0, 5), 30, 'envoyee', [L(byId.p7, 8), L(byId.p8, 2), L(byId.p4, 6)], { sentAt: D(monthsAgo(0, 6)) });
    mk('facture', 'c4', monthsAgo(0, 10), 30, 'brouillon', [L(byId.p9, 2), L(byId.p10, 2)]);
    mk('devis', 'c2', monthsAgo(0, 15), 30, 'brouillon', [L(byId.p1, 10), L(byId.p5, 2), L(byId.p11, 4)]);
    mk('proforma', 'c2', monthsAgo(0, 12), 30, 'envoyee', [L(byId.p1, 10), L(byId.p5, 2)],
        { sentAt: D(monthsAgo(0, 13)), notes: 'Proforma valable 30 jours — paiement à la commande.' });
    mk('bl', 'c5', monthsAgo(0, 3), 0, 'livree', pack.map((l) => ({ ...l, id: uid() })),
        { sourceDocId: venteZellige.id, deliveredAt: D(monthsAgo(0, 4)), stockApplied: true, notes: 'Livraison sur site — matériel installé et testé.' });
    mk('avoir', 'c4', monthsAgo(2, 4), 0, 'applique', [L(byId.p9, 1)],
        { sourceDocId: venteMobilier.id, validatedAt: D(monthsAgo(2, 5)), appliedAt: D(monthsAgo(2, 8)), notes: 'Avoir pour retour chaise — vérin défectueux.' });
    const bcAtlas = mk('bc', 'f1', monthsAgo(1, 10), 15, 'confirmee', [LP(byId.p1, 5), LP(byId.p2, 10)],
        { confirmedAt: D(monthsAgo(1, 11)), notes: 'Livraison attendue sous 15 jours. Paiement à 30 jours.' });
    mk('bc', 'f3', monthsAgo(0, 6), 10, 'confirmee', [LP(byId.p6, 10)], { confirmedAt: D(monthsAgo(0, 7)) });
    mk('bc', 'f4', monthsAgo(0, 14), 20, 'brouillon', [LP(byId.p9, 4), LP(byId.p10, 2)]);
    mk('br', 'f1', monthsAgo(0, 8), 0, 'receptionne', [LP(byId.p1, 5), LP(byId.p2, 10)],
        { sourceDocId: bcAtlas.id, receivedAt: D(monthsAgo(0, 8)), stockApplied: true, notes: 'Réception conforme — contrôle qualité validé.' });

    for (const d of docs) {
        const { lines, ...rest } = d;
        await prisma.document.create({
            data: { ...rest, lines: { create: lines.map((l, i) => ({ ...l, sortOrder: i })) } },
        });
    }

    const payments = docs.filter((d) => d.type === 'facture' && d.status === 'payee');
    for (const d of payments) {
        const ht = d.lines.reduce((s, l) => s + l.qty * l.price * (1 - l.remise / 100), 0);
        await prisma.payment.create({ data: { id: uid(), documentId: d.id, amount: ht * 1.2, method: d.paymentMethod, date: d.paidAt } });
    }

    const mvts = [];
    const M = (productId, type, qty, reason, date, extra = {}) =>
        mvts.push({ id: uid(), productId, warehouseId: 'w1', type, qty, reason, date: D(date), ...extra });

    M('p1', 'entree', 5, 'reception', monthsAgo(5, 3), { ref: 'BL-AT-2501', supplierId: 'f1', unitCost: 4200 });
    M('p2', 'entree', 10, 'reception', monthsAgo(5, 3), { ref: 'BL-AT-2501', supplierId: 'f1', unitCost: 950 });
    M('p5', 'entree', 4, 'reception', monthsAgo(5, 3), { ref: 'BL-AT-2501', supplierId: 'f1', unitCost: 1450 });
    M('p7', 'entree', 40, 'reception', monthsAgo(4, 6), { ref: 'BL-MB-1187', supplierId: 'f2', unitCost: 155 });
    M('p3', 'entree', 20, 'reception', monthsAgo(4, 6), { ref: 'BL-MB-1187', supplierId: 'f2', unitCost: 140 });
    M('p4', 'entree', 40, 'reception', monthsAgo(4, 6), { ref: 'BL-MB-1187', supplierId: 'f2', unitCost: 35 });
    M('p9', 'entree', 6, 'reception', monthsAgo(3, 5), { ref: 'BL-MP-0742', supplierId: 'f4', unitCost: 650 });
    M('p10', 'entree', 4, 'reception', monthsAgo(3, 5), { ref: 'BL-MP-0742', supplierId: 'f4', unitCost: 850 });
    M('p6', 'entree', 5, 'reception', monthsAgo(2, 8), { ref: 'BL-SP-0912', supplierId: 'f3', unitCost: 180 });
    M('p12', 'entree', 50, 'reception', monthsAgo(2, 8), { ref: 'BL-MB-1204', supplierId: 'f2', unitCost: 12 });
    M('p7', 'entree', 30, 'reception', monthsAgo(0, 4), { ref: 'BL-MB-1266', supplierId: 'f2', unitCost: 155 });

    docs.filter((d) => d.type === 'facture' && d.status !== 'brouillon').forEach((d) => {
        d.lines.forEach((l) => {
            const p = PRODUCTS.find((x) => x.label === l.label);
            if (p) M(p.id, 'sortie', l.qty, 'vente', toISO(d.date), { ref: d.number, clientId: d.clientId });
        });
    });

    M('p9', 'entree', 1, 'retour_client', monthsAgo(2, 2), { ref: venteMobilier.number, note: 'Chaise retournée — vérin défectueux' });
    M('p6', 'sortie', 2, 'retour_fournisseur', monthsAgo(2, 12), { ref: 'BL-SP-0912', supplierId: 'f3', note: 'Toners défectueux retournés' });
    M('p8', 'ajustement', -1, 'casse', monthsAgo(1, 25), { note: 'Boîte endommagée en manutention' });
    M('p12', 'ajustement', -2, 'inventaire', monthsAgo(1, 25), { note: 'Écart négatif — inventaire tournant' });
    M('p4', 'ajustement', 3, 'inventaire', monthsAgo(1, 25), { note: 'Écart positif — comptage' });

    mvts.sort((a, b) => a.date - b.date);
    const running = Object.fromEntries(PRODUCTS.map((p) => [p.id, p.stock]));
    let mvtSeq = 0;
    for (const m of mvts) {
        const delta = m.type === 'entree' ? m.qty : m.type === 'sortie' ? -m.qty : m.qty;
        running[m.productId] += delta;
        mvtSeq += 1;
        await prisma.stockMovement.create({
            data: { ...m, number: `MVT-${m.date.getFullYear()}-${String(mvtSeq).padStart(4, '0')}`, stockAfter: running[m.productId] },
        });
    }
    for (const p of PRODUCTS) await prisma.product.update({ where: { id: p.id }, data: { stock: running[p.id] } });

    await prisma.template.createMany({
        data: [
            { id: 't1', name: 'Pack poste de travail', type: 'devis', tvaEnabled: true, tvaRate: 20, notes: 'Devis valable 30 jours. Installation et configuration incluses.', lines: [L(byId.p1, 1), L(byId.p2, 1), L(byId.p3, 1)] },
            { id: 't2', name: 'Réassort consommables trimestriel', type: 'facture', tvaEnabled: true, tvaRate: 20, notes: SETTINGS.notes, lines: [L(byId.p7, 10), L(byId.p8, 2), L(byId.p6, 3)] },
            { id: 't3', name: 'Lot mobilier — bureau équipé', type: 'devis', tvaEnabled: true, tvaRate: 20, notes: 'Livraison et montage inclus. Acompte de 40 % à la commande.', lines: [L(byId.p10, 1), L(byId.p9, 1)] },
        ],
    });

    for (const d of docs) {
        const key = `${d.type}|${d.date.getFullYear()}`;
        const n = Number(d.number.split('-')[2]);
        const [type, year] = key.split('|');
        const cur = await prisma.numberSequence.findUnique({ where: { type_year: { type, year: Number(year) } } });
        if (!cur || cur.lastValue < n) {
            await prisma.numberSequence.upsert({
                where: { type_year: { type, year: Number(year) } },
                create: { type, year: Number(year), lastValue: n },
                update: { lastValue: n },
            });
        }
    }
    await prisma.numberSequence.upsert({
        where: { type_year: { type: 'mvt', year: new Date().getFullYear() } },
        create: { type: 'mvt', year: new Date().getFullYear(), lastValue: mvtSeq },
        update: { lastValue: mvtSeq },
    });

    await prisma.auditLog.createMany({
        data: [
            { id: uid(), at: ago(0), userId: 'u1', userName: 'Mustapha OUAHMANE', action: 'login', detail: 'Connexion (session 30 j)', tone: 'success' },
            { id: uid(), at: ago(1), userId: 'u2', userName: 'Salma Bennani', action: 'user_update', detail: 'Statut de Karim Tazi → suspendu', tone: 'warning' },
            { id: uid(), at: ago(2), userId: 'u3', userName: 'Youssef El Amrani', action: 'login', detail: 'Connexion', tone: 'success' },
            { id: uid(), at: ago(4), userId: 'u1', userName: 'Mustapha OUAHMANE', action: 'permissions_update', detail: 'Rôle Aide-comptable : accès Rapports accordé', tone: 'info' },
        ],
    });

    console.log(`Seed terminé — ${docs.length} documents, ${mvts.length} mouvements, ${PRODUCTS.length} produits.`);
    console.log(`Super Admin : ${adminEmail} / ${adminPassword}`);
    console.log('Équipe : admin@ · staff@ · comptable@mouahmane.com / Equipe!2026');
}

main()
    .catch((e) => { console.error(e); process.exit(1); })
    .finally(() => prisma.$disconnect());
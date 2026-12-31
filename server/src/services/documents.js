import { randomUUID } from 'node:crypto';
import { prisma } from '../lib/prisma.js';
import { badRequest, notFound, conflict } from '../lib/http.js';
import { nextNumber } from './numbering.js';

export const DOC_CFG = {
  devis: { party: 'clientId', flow: ['brouillon', 'envoyee', 'accepte', 'converti'], convertsTo: ['facture', 'proforma'] },
  proforma: { party: 'clientId', flow: ['brouillon', 'envoyee', 'converti'], convertsTo: ['facture'] },
  facture: { party: 'clientId', flow: ['brouillon', 'envoyee', 'payee'], convertsTo: ['avoir', 'bl'] },
  bl: { party: 'clientId', flow: ['brouillon', 'prepare', 'expedie', 'livree'], convertsTo: ['facture'] },
  avoir: { party: 'clientId', flow: ['brouillon', 'valide', 'applique'], convertsTo: [] },
  bc: { party: 'supplierId', flow: ['brouillon', 'confirmee', 'receptionnee'], convertsTo: ['br'] },
  br: { party: 'supplierId', flow: ['brouillon', 'receptionne'], convertsTo: [] },
};

const STAMPS = {
  envoyee: 'sentAt', accepte: 'acceptedAt', confirmee: 'confirmedAt', receptionnee: 'receivedAt',
  receptionne: 'receivedAt', prepare: 'preparedAt', expedie: 'shippedAt', livree: 'deliveredAt',
  valide: 'validatedAt', applique: 'appliedAt', payee: 'paidAt',
};

export const PURCHASE_TYPES = ['bc', 'br'];
export const isPurchase = (t) => PURCHASE_TYPES.includes(t);

export async function audit(user, action, detail, tone = 'info') {
  await prisma.auditLog.create({
    data: {
      id: randomUUID(), at: new Date(), userId: user?.id || null,
      userName: user?.name || 'Système', action, detail, tone,
    },
  });
  const count = await prisma.auditLog.count();
  if (count > 500) {
    const old = await prisma.auditLog.findMany({ orderBy: { at: 'desc' }, skip: 500, select: { id: true } });
    await prisma.auditLog.deleteMany({ where: { id: { in: old.map((o) => o.id) } } });
  }
}

export async function getSettings(tx = prisma) {
  const row = await tx.setting.findUnique({ where: { key: 'app' } });
  return row?.value || {};
}

export async function createDocument(tx, body, settings) {
  const cfg = DOC_CFG[body.type];
  if (!cfg) throw badRequest('Type de document inconnu.');
  const partyId = body[cfg.party];
  if (!partyId) throw badRequest(isPurchase(body.type) ? 'Fournisseur requis.' : 'Client requis.');
  if (!Array.isArray(body.lines) || !body.lines.length) throw badRequest('Au moins une ligne est requise.');

  const id = body.id || randomUUID();
  const year = String(body.date).slice(0, 4);
  const number = body.number || await nextNumber(tx, body.type, year, settings.prefix);

  return tx.document.create({
    data: {
      id, number, type: body.type, status: body.status || 'brouillon',
      date: new Date(`${body.date}T00:00:00`),
      dueDate: body.dueDate ? new Date(`${body.dueDate}T00:00:00`) : null,
      tvaEnabled: Boolean(body.tvaEnabled), tvaRate: Number(body.tvaRate ?? 20),
      notes: body.notes || null,
      clientId: cfg.party === 'clientId' ? partyId : null,
      supplierId: cfg.party === 'supplierId' ? partyId : null,
      sourceDocId: body.sourceDocId || null,
      lines: {
        create: body.lines.map((l, i) => ({
          id: l.id || randomUUID(), label: l.label, qty: Number(l.qty) || 0,
          price: Number(l.price) || 0, remise: Number(l.remise) || 0, sortOrder: i,
        })),
      },
    },
    include: { lines: true },
  });
}

export async function changeStatus(tx, doc, status, settings, extra = {}) {
  const cfg = DOC_CFG[doc.type];
  if (!cfg.flow.includes(status)) throw badRequest('Statut invalide pour ce type de document.');
  const data = { status };
  const stamp = STAMPS[status];
  if (stamp && !doc[stamp]) data[stamp] = new Date();
  if (status === 'payee') {
    data.paymentMethod = extra.method || doc.paymentMethod || 'Virement bancaire';
    if (extra.date) data.paidAt = new Date(`${extra.date}T00:00:00`);
  }
  if (doc.type === 'facture' && status !== 'payee') { data.paidAt = null; data.paymentMethod = null; }
  const updated = await tx.document.update({ where: { id: doc.id }, data, include: { lines: true } });
  return updated;
}

export async function convertDocument(tx, source, targetType, newId, settings) {
  const cfg = DOC_CFG[source.type];
  if (!cfg.convertsTo.includes(targetType)) throw badRequest('Conversion non autorisée pour ce type.');
  if (source.convertedToId) throw conflict('Ce document a déjà été converti.');
  const targetCfg = DOC_CFG[targetType];
  const crossParty = cfg.party !== targetCfg.party;
  const partyId = crossParty
    ? (source.supplierId || source.clientId)
    : (source[targetCfg.party] || source[cfg.party]);
  if (!partyId) throw badRequest('Tiers manquant pour la conversion.');

  const products = await tx.product.findMany({ where: { deletedAt: null } });
  const lines = source.lines.slice().sort((a, b) => a.sortOrder - b.sortOrder).map((l) => {
    const p = products.find((x) => x.label === l.label);
    const price = crossParty && p ? (isPurchase(targetType) ? p.purchasePrice : p.price) : l.price;
    return { id: randomUUID(), label: l.label, qty: l.qty, price, remise: l.remise };
  });

  const today = new Date().toISOString().slice(0, 10);
  const created = await createDocument(tx, {
    id: newId || randomUUID(), type: targetType, [targetCfg.party]: partyId,
    date: today, dueDate: addDays(today, settings.terms ?? 30),
    tvaEnabled: source.tvaEnabled, tvaRate: source.tvaRate, notes: source.notes,
    lines, sourceDocId: source.id,
  }, settings);

  const sourcePatch = { convertedToId: created.id };
  if (cfg.flow.includes('converti')) sourcePatch.status = 'converti';
  const updatedSource = await tx.document.update({ where: { id: source.id }, data: sourcePatch, include: { lines: true } });
  return { created, updatedSource };
}

export const addDays = (isoDate, days) => {
  const d = new Date(`${isoDate}T00:00:00`);
  d.setDate(d.getDate() + Number(days));
  return d.toISOString().slice(0, 10);
};

export async function loadDoc(tx, id) {
  const doc = await tx.document.findFirst({ where: { id, deletedAt: null }, include: { lines: true } });
  if (!doc) throw notFound('Document introuvable.');
  return doc;
}
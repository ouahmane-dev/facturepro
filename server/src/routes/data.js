import { randomUUID } from 'node:crypto';
import { prisma, TX } from '../lib/prisma.js';
import { ok, badRequest } from '../lib/http.js';
import { partyToRow, productToRow } from '../lib/mappers.js';
import { audit, getSettings } from '../services/documents.js';
import { syncSequences } from '../services/numbering.js';

export default async function dataRoutes(app) {
  app.get('/export', { preHandler: app.guard('backups.view') }, async () => {
    const [clients, suppliers, warehouses, catalog, documents, movements, templates, settings] = await Promise.all([
      prisma.client.findMany({ where: { deletedAt: null } }),
      prisma.supplier.findMany({ where: { deletedAt: null } }),
      prisma.warehouse.findMany(),
      prisma.product.findMany({ where: { deletedAt: null } }),
      prisma.document.findMany({ where: { deletedAt: null }, include: { lines: true } }),
      prisma.stockMovement.findMany(),
      prisma.template.findMany(),
      getSettings(),
    ]);
    const { mapParty, mapProduct, mapWarehouse, mapDocument, mapMovement, mapTemplate } = await import('../lib/mappers.js');
    return {
      clients: clients.map(mapParty), suppliers: suppliers.map(mapParty),
      warehouses: warehouses.map(mapWarehouse), catalog: catalog.map(mapProduct),
      invoices: documents.map(mapDocument), movements: movements.map(mapMovement),
      templates: templates.map(mapTemplate), settings, exportedAt: new Date().toISOString(),
    };
  });

  app.post('/import', { preHandler: app.guard('backups.manage') }, async (req) => {
    const data = req.body;
    if (!data || !Array.isArray(data.clients) || !Array.isArray(data.invoices)) {
      throw badRequest('Fichier invalide : structure attendue { clients, invoices, … }.');
    }
    await prisma.$transaction(async (tx) => {
      await tx.documentLine.deleteMany({});
      await tx.payment.deleteMany({});
      await tx.document.deleteMany({});
      await tx.stockMovement.deleteMany({});
      await tx.product.deleteMany({});
      await tx.client.deleteMany({});
      await tx.supplier.deleteMany({});
      await tx.warehouse.deleteMany({});
      await tx.template.deleteMany({});
      await tx.numberSequence.deleteMany({});

      for (const w of data.warehouses || []) {
        await tx.warehouse.create({ data: { id: w.id, name: w.name, address: w.address || null, isDefault: Boolean(w.isDefault) } });
      }
      for (const c of data.clients) await tx.client.create({ data: { id: c.id, ...partyToRow(c) } });
      for (const s of data.suppliers || []) await tx.supplier.create({ data: { id: s.id, ...partyToRow(s) } });
      for (const [i, p] of (data.catalog || []).entries()) {
        await tx.product.create({ data: { id: p.id, ...productToRow(p), sortOrder: i } });
      }
      for (const d of data.invoices) {
        await tx.document.create({
          data: {
            id: d.id, number: d.number, type: d.type, status: d.status,
            date: new Date(`${d.date}T00:00:00`),
            dueDate: d.dueDate ? new Date(`${d.dueDate}T00:00:00`) : null,
            tvaEnabled: Boolean(d.tvaEnabled), tvaRate: Number(d.tvaRate ?? 20), notes: d.notes || null,
            clientId: d.clientId || null, supplierId: d.supplierId || null,
            sourceDocId: null, convertedToId: null,
            lines: { create: (d.lines || []).map((l, i) => ({ id: l.id || randomUUID(), label: l.label, qty: l.qty, price: l.price, remise: l.remise || 0, sortOrder: i })) },
          },
        });
      }
      for (const d of data.invoices) {
        if (d.sourceDocId || d.convertedToId) {
          await tx.document.update({ where: { id: d.id }, data: { sourceDocId: d.sourceDocId || null, convertedToId: d.convertedToId || null } });
        }
      }
      for (const m of data.movements || []) {
        await tx.stockMovement.create({
          data: {
            id: m.id, number: m.number, productId: m.productId, warehouseId: m.warehouseId || null,
            type: m.type, qty: m.qty, reason: m.reason, date: new Date(`${m.date}T00:00:00`),
            ref: m.ref || null, supplierId: m.supplierId || null, clientId: m.clientId || null,
            unitCost: m.unitCost ?? null, note: m.note || null, stockAfter: m.stockAfter ?? 0,
          },
        });
      }
      for (const t of data.templates || []) {
        await tx.template.create({
          data: { id: t.id, name: t.name, type: t.type, tvaEnabled: Boolean(t.tvaEnabled), tvaRate: Number(t.tvaRate ?? 20), notes: t.notes || null, lines: t.lines || [] },
        });
      }
      if (data.settings) {
        await tx.setting.upsert({ where: { key: 'app' }, create: { key: 'app', value: data.settings }, update: { value: data.settings } });
      }
      await syncSequences(tx);
    }, TX);
    await audit(req.user, 'data_import', 'Données importées', 'warning');
    return ok({ reload: true });
  });
}
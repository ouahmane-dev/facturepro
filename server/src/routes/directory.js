import { prisma } from '../lib/prisma.js';
import { registerCrud, trashPatch, ensureUnused } from '../lib/crud.js';
import { ok } from '../lib/http.js';
import { mapParty, mapProduct, mapWarehouse, partyToRow, productToRow } from '../lib/mappers.js';
import { parse, partySchema, productSchema } from '../schemas.js';
import { audit } from '../services/documents.js';

export default async function directoryRoutes(app) {
  registerCrud(app, {
    path: 'clients', model: 'client', perm: 'clients', label: 'Client',
    map: mapParty, toRow: partyToRow, orderBy: { name: 'asc' },
    beforeDelete: (row) => ensureUnused('document', 'clientId', row.id, 'Ce client a des documents liés. Supprimez-les d’abord.'),
    afterPatch: trashPatch,
  });

  registerCrud(app, {
    path: 'suppliers', model: 'supplier', perm: 'suppliers', label: 'Fournisseur',
    map: mapParty, toRow: partyToRow, orderBy: { name: 'asc' },
    beforeDelete: (row) => ensureUnused('document', 'supplierId', row.id, 'Ce fournisseur a des documents liés. Supprimez-les d’abord.'),
    afterPatch: trashPatch,
  });

  // registerCrud les enregistre déjà.

  app.get('/catalog', { preHandler: app.guard('catalog.view') }, async () => ({
    data: (await prisma.product.findMany({ where: { deletedAt: null }, orderBy: { sortOrder: 'asc' } })).map(mapProduct),
  }));

  app.post('/catalog', { preHandler: app.guard('catalog.edit') }, async (req) => {
    const body = parse(productSchema, req.body);
    const max = await prisma.product.aggregate({ _max: { sortOrder: true } });
    const row = await prisma.product.create({
      data: { id: body.id || crypto.randomUUID(), ...productToRow(body), sortOrder: (max._max.sortOrder ?? 0) + 1 },
    });
    await audit(req.user, 'product_create', `Produit créé : ${row.label}`);
    return ok({ catalog: [mapProduct(row)] });
  });

  app.patch('/catalog/:id', { preHandler: app.guard('catalog.edit') }, async (req) => {
    const current = await prisma.product.findUnique({ where: { id: req.params.id } });
    if (!current) throw new Error('Produit introuvable.');
    const body = { ...current, ...req.body, if: undefined };
    const row = await prisma.product.update({ where: { id: req.params.id }, data: productToRow(body) });
    await audit(req.user, 'product_update', `Produit modifié : ${row.label}`);
    return ok({ catalog: [mapProduct(row)] });
  });

  app.delete('/catalog/:id', { preHandler: app.guard('catalog.edit') }, async (req) => {
    const row = await prisma.product.findUnique({ where: { id: req.params.id } });
    if (!row) throw new Error('Produit introuvable.');
    await prisma.product.update({ where: { id: row.id }, data: { deletedAt: new Date() } });
    await audit(req.user, 'product_delete', `Produit supprimé : ${row.label}`, 'danger');
    return ok(await trashPatch());
  });

  app.post('/catalog/reorder', { preHandler: app.guard('catalog.edit') }, async (req) => {
    const ids = Array.isArray(req.body?.ids) ? req.body.ids : [];
    await prisma.$transaction(ids.map((id, i) => prisma.product.update({ where: { id }, data: { sortOrder: i } })));
    const rows = await prisma.product.findMany({ where: { deletedAt: null }, orderBy: { sortOrder: 'asc' } });
    return ok({ catalog: rows.map(mapProduct) });
  });

  app.get('/warehouses', { preHandler: app.guard('catalog.view') }, async () => ({
    data: (await prisma.warehouse.findMany()).map(mapWarehouse),
  }));
}
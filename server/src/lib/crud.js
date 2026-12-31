import { randomUUID } from 'node:crypto';
import { prisma } from './prisma.js';
import { ok, notFound, conflict, badRequest } from './http.js';
import { audit } from '../services/documents.js';

export function registerCrud(app, cfg) {
  const { path, model, perm, map, toRow, label, softDelete = true, orderBy = { createdAt: 'asc' } } = cfg;
  const db = prisma[model];

  app.get(`/${path}`, { preHandler: app.guard(`${perm}.view`) }, async () => {
    const rows = await db.findMany({ where: softDelete ? { deletedAt: null } : {}, orderBy });
    return { data: rows.map(map) };
  });

  app.post(`/${path}`, { preHandler: app.guard(`${perm}.create`) }, async (req) => {
    const body = req.body || {};
    if (!body.name && !body.label) throw badRequest('Nom ou désignation requis.');
    const id = body.id || randomUUID();
    const row = await db.create({ data: { id, ...toRow(body), ...(cfg.extraCreate?.(body) || {}) } });
    await audit(req.user, `${path}_create`, `${label} créé : ${row.name || row.label}`);
    return ok({ [path]: [map(row)] });
  });

  app.patch(`/${path}/:id`, { preHandler: app.guard(`${perm}.edit`) }, async (req) => {
    const exists = await db.findUnique({ where: { id: req.params.id } });
    if (!exists) throw notFound();
    const row = await db.update({ where: { id: req.params.id }, data: toRow({ ...exists, ...req.body, if: req.body.if ?? exists.taxId }) });
    await audit(req.user, `${path}_update`, `${label} modifié : ${row.name || row.label}`);
    return ok({ [path]: [map(row)] });
  });

  app.delete(`/${path}/:id`, { preHandler: app.guard(`${perm}.delete`) }, async (req) => {
    const row = await db.findUnique({ where: { id: req.params.id } });
    if (!row) throw notFound();
    if (cfg.beforeDelete) await cfg.beforeDelete(row);
    if (softDelete) await db.update({ where: { id: row.id }, data: { deletedAt: new Date() } });
    else await db.delete({ where: { id: row.id } });
    await audit(req.user, `${path}_delete`, `${label} supprimé : ${row.name || row.label}`, 'danger');
    return ok(await cfg.afterPatch?.() || {});
  });
}

export async function trashPatch() {
  const [clients, suppliers, documents, products] = await Promise.all([
    prisma.client.findMany({ where: { deletedAt: { not: null } } }),
    prisma.supplier.findMany({ where: { deletedAt: { not: null } } }),
    prisma.document.findMany({ where: { deletedAt: { not: null } }, include: { lines: true } }),
    prisma.product.findMany({ where: { deletedAt: { not: null } } }),
  ]);
  const { mapParty, mapDocument, mapProduct, mapTrash } = await import('./mappers.js');
  return {
    clients: [], suppliers: [], documents: [], catalog: [],
    trash: [
      ...documents.map((r) => mapTrash('invoice', r, mapDocument)),
      ...clients.map((r) => mapTrash('client', r, mapParty)),
      ...suppliers.map((r) => mapTrash('supplier', r, mapParty)),
      ...products.map((r) => mapTrash('product', r, mapProduct)),
    ].sort((a, b) => b.deletedAt.localeCompare(a.deletedAt)),
  };
}

export const ensureUnused = async (model, field, id, message) => {
  const count = await prisma[model].count({ where: { [field]: id, deletedAt: null } });
  if (count > 0) throw conflict(message);
};
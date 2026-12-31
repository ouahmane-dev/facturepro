import { prisma } from '../lib/prisma.js';
import { loadPermissions } from '../lib/permissions.js';
import { trashPatch } from '../lib/crud.js';
import {
  mapParty, mapProduct, mapWarehouse, mapDocument, mapMovement, mapTemplate, mapUser, mapAudit,
} from '../lib/mappers.js';
import { getSettings } from '../services/documents.js';

export default async function bootstrapRoutes(app) {
  app.get('/bootstrap', { preHandler: app.authenticate }, async (req) => {
    const [clients, suppliers, warehouses, products, documents, movements, templates, users, audits, rolePerms, settings] =
      await Promise.all([
        prisma.client.findMany({ where: { deletedAt: null }, orderBy: { name: 'asc' } }),
        prisma.supplier.findMany({ where: { deletedAt: null }, orderBy: { name: 'asc' } }),
        prisma.warehouse.findMany({ orderBy: { name: 'asc' } }),
        prisma.product.findMany({ where: { deletedAt: null }, orderBy: { sortOrder: 'asc' } }),
        prisma.document.findMany({ where: { deletedAt: null }, include: { lines: true }, orderBy: { date: 'asc' } }),
        prisma.stockMovement.findMany({ orderBy: { date: 'asc' } }),
        prisma.template.findMany({ orderBy: { createdAt: 'asc' } }),
        prisma.user.findMany({ orderBy: { createdAt: 'asc' } }),
        prisma.auditLog.findMany({ orderBy: { at: 'desc' }, take: 250 }),
        loadPermissions(),
        getSettings(),
      ]);
    const { trash } = await trashPatch();
    return {
      ok: true,
      data: {
        settings,
        clients: clients.map(mapParty),
        suppliers: suppliers.map(mapParty),
        warehouses: warehouses.map(mapWarehouse),
        catalog: products.map(mapProduct),
        invoices: documents.map(mapDocument),
        movements: movements.map(mapMovement),
        templates: templates.map(mapTemplate),
        users: users.map(mapUser),
        audit: audits.map(mapAudit),
        rolePerms,
        trash,
      },
    };
  });
}
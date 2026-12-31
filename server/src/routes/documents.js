import { randomUUID } from 'node:crypto';
import { prisma, TX } from '../lib/prisma.js';
import { ok, badRequest, conflict } from '../lib/http.js';
import { mapDocument, mapProduct, mapMovement } from '../lib/mappers.js';
import { trashPatch } from '../lib/crud.js';
import { parse, documentSchema } from '../schemas.js';
import {
  audit, createDocument, changeStatus, convertDocument, loadDoc, getSettings, DOC_CFG, addDays,
} from '../services/documents.js';
import { applyDocumentStock } from '../services/stock.js';

const permOf = (type) => ({
  devis: 'devis', proforma: 'proforma', facture: 'invoices',
  bl: 'delivery', avoir: 'creditnotes', bc: 'purchases', br: 'purchases',
}[type] || 'invoices');

export default async function documentRoutes(app) {
  app.get('/documents', { preHandler: app.guard('invoices.view') }, async (req) => {
    const { type, clientId, supplierId } = req.query;
    const rows = await prisma.document.findMany({
      where: {
        deletedAt: null,
        ...(type ? { type } : {}),
        ...(clientId ? { clientId } : {}),
        ...(supplierId ? { supplierId } : {}),
      },
      include: { lines: true },
      orderBy: { date: 'desc' },
    });
    return { data: rows.map(mapDocument) };
  });

  app.post('/documents', { preHandler: app.authenticate }, async (req) => {
    const body = parse(documentSchema, req.body);
    const perm = permOf(body.type);
    if (!(await import('../lib/permissions.js').then((m) => m.hasPermission(req.user, `${perm}.create`)))) {
      throw Object.assign(new Error('Action non autorisée pour votre profil.'), { status: 403 });
    }
    const doc = await prisma.$transaction(async (tx) => {
      const settings = await getSettings(tx);
      return createDocument(tx, body, settings);
    }, TX);
    await audit(req.user, 'document_create', `${body.type.toUpperCase()} créé : ${doc.number}`);
    return ok({ documents: [mapDocument(doc)] });
  });

  app.patch('/documents/:id', { preHandler: app.authenticate }, async (req) => {
    const doc = await prisma.$transaction(async (tx) => {
      const current = await loadDoc(tx, req.params.id);
      const perm = permOf(current.type);
      const allowed = await import('../lib/permissions.js').then((m) => m.hasPermission(req.user, `${perm}.edit`));
      if (!allowed) throw Object.assign(new Error('Action non autorisée.'), { status: 403 });
      const b = req.body || {};
      await tx.documentLine.deleteMany({ where: { documentId: current.id } });
      return tx.document.update({
        where: { id: current.id },
        data: {
          date: b.date ? new Date(`${b.date}T00:00:00`) : current.date,
          dueDate: b.dueDate ? new Date(`${b.dueDate}T00:00:00`) : null,
          tvaEnabled: b.tvaEnabled ?? current.tvaEnabled,
          tvaRate: b.tvaRate ?? current.tvaRate,
          notes: b.notes ?? current.notes,
          clientId: b.clientId ?? current.clientId,
          supplierId: b.supplierId ?? current.supplierId,
          sourceDocId: b.sourceDocId ?? current.sourceDocId,
          lines: {
            create: (b.lines || []).map((l, i) => ({
              id: l.id || randomUUID(), label: l.label, qty: Number(l.qty) || 0,
              price: Number(l.price) || 0, remise: Number(l.remise) || 0, sortOrder: i,
            })),
          },
        },
        include: { lines: true },
      });
    }, TX);
    await audit(req.user, 'document_update', `Document modifié : ${doc.number}`);
    return ok({ documents: [mapDocument(doc)] });
  });

  app.post('/documents/:id/status', { preHandler: app.authenticate }, async (req) => {
    const status = req.body?.status;
    if (!status) throw badRequest('Statut requis.');
    const result = await prisma.$transaction(async (tx) => {
      const current = await loadDoc(tx, req.params.id);
      const perm = permOf(current.type);
      const mod = await import('../lib/permissions.js');
      const allowed = (await mod.hasPermission(req.user, `${perm}.edit`)) || (await mod.hasPermission(req.user, `${perm}.manage`));
      if (!allowed) throw Object.assign(new Error('Action non autorisée.'), { status: 403 });
      const settings = await getSettings(tx);
      const updated = await changeStatus(tx, current, status, settings, req.body || {});
      let stock = { movements: [], products: [] };
      if ((updated.type === 'br' && status === 'receptionne') || (updated.type === 'bl' && status === 'livree')) {
        stock = await applyDocumentStock(tx, updated, settings);
      }
      if (updated.type === 'facture' && status === 'payee') {
        const total = updated.lines.reduce((s, l) => s + l.qty * l.price * (1 - l.remise / 100), 0);
        await tx.payment.create({
          data: {
            id: randomUUID(), documentId: updated.id,
            amount: total * (updated.tvaEnabled ? 1 + updated.tvaRate / 100 : 1),
            method: updated.paymentMethod, date: updated.paidAt,
          },
        });
      }
      if (updated.type === 'facture' && status !== 'payee') {
        await tx.payment.deleteMany({ where: { documentId: updated.id } });
      }
      return { updated, stock };
    }, TX);
    await audit(req.user, 'document_status', `${result.updated.number} → ${status}`);
    return ok({
      documents: [mapDocument(result.updated)],
      catalog: result.stock.products.map(mapProduct),
      movements: result.stock.movements.map(mapMovement),
    });
  });

  app.post('/documents/:id/convert', { preHandler: app.authenticate }, async (req) => {
    const targetType = req.body?.targetType;
    if (!targetType) throw badRequest('Type cible requis.');
    const result = await prisma.$transaction(async (tx) => {
      const source = await loadDoc(tx, req.params.id);
      const mod = await import('../lib/permissions.js');
      if (!(await mod.hasPermission(req.user, `${permOf(targetType)}.create`))) {
        throw Object.assign(new Error('Action non autorisée.'), { status: 403 });
      }
      const settings = await getSettings(tx);
      return convertDocument(tx, source, targetType, req.body?.id, settings);
    }, TX);
    await audit(req.user, 'document_convert', `${result.updatedSource.number} → ${result.created.number}`, 'success');
    return ok({ documents: [mapDocument(result.created), mapDocument(result.updatedSource)] });
  });

  app.post('/documents/:id/duplicate', { preHandler: app.authenticate }, async (req) => {
    const doc = await prisma.$transaction(async (tx) => {
      const source = await loadDoc(tx, req.params.id);
      const mod = await import('../lib/permissions.js');
      if (!(await mod.hasPermission(req.user, `${permOf(source.type)}.create`))) {
        throw Object.assign(new Error('Action non autorisée.'), { status: 403 });
      }
      const settings = await getSettings(tx);
      const cfg = DOC_CFG[source.type];
      const today = new Date().toISOString().slice(0, 10);
      return createDocument(tx, {
        id: req.body?.id || randomUUID(), type: source.type,
        [cfg.party]: source[cfg.party], date: today,
        dueDate: addDays(today, settings.terms ?? 30),
        tvaEnabled: source.tvaEnabled, tvaRate: source.tvaRate, notes: source.notes,
        lines: source.lines.slice().sort((a, b) => a.sortOrder - b.sortOrder)
          .map((l) => ({ label: l.label, qty: l.qty, price: l.price, remise: l.remise })),
      }, settings);
    }, TX);
    await audit(req.user, 'document_duplicate', `Document dupliqué : ${doc.number}`);
    return ok({ documents: [mapDocument(doc)] });
  });

  app.delete('/documents/:id', { preHandler: app.authenticate }, async (req) => {
    const doc = await prisma.document.findFirst({ where: { id: req.params.id, deletedAt: null } });
    if (!doc) throw conflict('Document introuvable.');
    const mod = await import('../lib/permissions.js');
    const allowed = (await mod.hasPermission(req.user, `${permOf(doc.type)}.delete`))
      || (await mod.hasPermission(req.user, `${permOf(doc.type)}.manage`));
    if (!allowed) throw Object.assign(new Error('Action non autorisée.'), { status: 403 });
    await prisma.document.update({ where: { id: doc.id }, data: { deletedAt: new Date() } });
    await audit(req.user, 'document_delete', `Document supprimé : ${doc.number}`, 'danger');
    const patch = await trashPatch();
    return ok({ ...patch, documents: [], removedIds: [doc.id] });
  });

  app.post('/documents/:id/remind', { preHandler: app.guard('reminders.send') }, async (req) => {
    const doc = await prisma.document.update({
      where: { id: req.params.id },
      data: { remindedAt: new Date(), reminderCount: { increment: 1 }, snoozedUntil: null },
      include: { lines: true },
    });
    await audit(req.user, 'reminder_send', `Relance envoyée : ${doc.number}`);
    return ok({ documents: [mapDocument(doc)] });
  });

  app.post('/documents/:id/snooze', { preHandler: app.guard('reminders.send') }, async (req) => {
    const days = Number(req.body?.days);
    const doc = await prisma.document.update({
      where: { id: req.params.id },
      data: { snoozedUntil: days === 0 ? null : new Date(`${addDays(new Date().toISOString().slice(0, 10), days)}T00:00:00`) },
      include: { lines: true },
    });
    return ok({ documents: [mapDocument(doc)] });
  });
}
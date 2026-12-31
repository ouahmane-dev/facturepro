import { randomUUID } from 'node:crypto';
import { prisma, TX } from '../lib/prisma.js';
import { ok, badRequest, notFound } from '../lib/http.js';
import { mapDocument } from '../lib/mappers.js';
import { changeStatus, audit } from '../services/documents.js';

export default async function paymentRoutes(app) {
  app.get('/payments', { preHandler: app.guard('payments.view') }, async () => ({
    data: await prisma.payment.findMany({ orderBy: { date: 'desc' } }),
  }));

  app.post('/documents/:id/payments', { preHandler: app.guard('payments.manage') }, async (req) => {
    const { method, date } = req.body || {};
    const doc = await prisma.$transaction(async (tx) => {
      const current = await tx.document.findFirst({ where: { id: req.params.id, deletedAt: null }, include: { lines: true } });
      if (!current) throw notFound('Facture introuvable.');
      if (current.type !== 'facture') throw badRequest('Seules les factures peuvent être encaissées.');
      const updated = await changeStatus(tx, current, 'payee', {}, { method, date });
      const total = updated.lines.reduce((s, l) => s + l.qty * l.price * (1 - l.remise / 100), 0)
        * (updated.tvaEnabled ? 1 + updated.tvaRate / 100 : 1);
      await tx.payment.deleteMany({ where: { documentId: updated.id } });
      await tx.payment.create({
        data: { id: randomUUID(), documentId: updated.id, amount: total, method: updated.paymentMethod, date: updated.paidAt },
      });
      return updated;
    }, TX);
    await audit(req.user, 'payment_create', `Paiement enregistré : ${doc.number}`, 'success');
    return ok({ documents: [mapDocument(doc)] });
  });

  app.delete('/documents/:id/payments', { preHandler: app.guard('payments.manage') }, async (req) => {
    const doc = await prisma.$transaction(async (tx) => {
      const current = await tx.document.findFirst({ where: { id: req.params.id }, include: { lines: true } });
      if (!current) throw notFound('Facture introuvable.');
      await tx.payment.deleteMany({ where: { documentId: current.id } });
      return tx.document.update({
        where: { id: current.id },
        data: { status: 'envoyee', paidAt: null, paymentMethod: null },
        include: { lines: true },
      });
    }, TX);
    await audit(req.user, 'payment_delete', `Paiement annulé : ${doc.number}`, 'warning');
    return ok({ documents: [mapDocument(doc)] });
  });
}
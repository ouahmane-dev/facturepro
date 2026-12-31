import { randomUUID } from 'node:crypto';
import { prisma } from '../lib/prisma.js';
import { ok, notFound } from '../lib/http.js';
import { mapTemplate } from '../lib/mappers.js';
import { audit } from '../services/documents.js';

const toRow = (b) => ({
  name: b.name, type: b.type || 'facture', tvaEnabled: Boolean(b.tvaEnabled),
  tvaRate: Number(b.tvaRate ?? 20), notes: b.notes || null, lines: b.lines || [],
});

export default async function templateRoutes(app) {
  app.get('/templates', { preHandler: app.guard('templates.view') }, async () => ({
    data: (await prisma.template.findMany({ orderBy: { createdAt: 'asc' } })).map(mapTemplate),
  }));

  app.post('/templates', { preHandler: app.guard('templates.edit') }, async (req) => {
    const row = await prisma.template.create({ data: { id: req.body?.id || randomUUID(), ...toRow(req.body || {}) } });
    await audit(req.user, 'template_create', `Modèle créé : ${row.name}`);
    return ok({ templates: [mapTemplate(row)] });
  });

  app.patch('/templates/:id', { preHandler: app.guard('templates.edit') }, async (req) => {
    const current = await prisma.template.findUnique({ where: { id: req.params.id } });
    if (!current) throw notFound();
    const row = await prisma.template.update({ where: { id: req.params.id }, data: toRow({ ...current, ...req.body }) });
    await audit(req.user, 'template_update', `Modèle modifié : ${row.name}`);
    return ok({ templates: [mapTemplate(row)] });
  });

  app.delete('/templates/:id', { preHandler: app.guard('templates.edit') }, async (req) => {
    const row = await prisma.template.findUnique({ where: { id: req.params.id } });
    if (!row) throw notFound();
    await prisma.template.delete({ where: { id: row.id } });
    await audit(req.user, 'template_delete', `Modèle supprimé : ${row.name}`, 'danger');
    return ok({ templates: [], removedTemplates: [row.id] });
  });
}
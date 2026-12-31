import { prisma, TX } from '../lib/prisma.js';
import { ok } from '../lib/http.js';
import { mapMovement, mapProduct } from '../lib/mappers.js';
import { parse, movementSchema } from '../schemas.js';
import { applyMovement } from '../services/stock.js';
import { audit, getSettings } from '../services/documents.js';

export default async function movementRoutes(app) {
  app.get('/movements', { preHandler: app.guard('catalog.view') }, async (req) => {
    const { productId, type } = req.query;
    const rows = await prisma.stockMovement.findMany({
      where: { ...(productId ? { productId } : {}), ...(type ? { type } : {}) },
      orderBy: { date: 'desc' },
    });
    return { data: rows.map(mapMovement) };
  });

  app.post('/movements', { preHandler: app.guard('catalog.edit') }, async (req) => {
    const body = parse(movementSchema, req.body);
    const result = await prisma.$transaction(async (tx) => {
      const settings = await getSettings(tx);
      return applyMovement(tx, body, { allowNegative: Boolean(settings?.stock?.allowNegative) });
    }, TX);
    await audit(req.user, 'stock_movement', `${body.type} ${body.qty} — ${result.product.label}`);
    return ok({ movements: [mapMovement(result.movement)], catalog: [mapProduct(result.product)] });
  });
}
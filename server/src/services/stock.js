import { randomUUID } from 'node:crypto';
import { badRequest, notFound } from '../lib/http.js';
import { nextMovementNumber } from './numbering.js';

const deltaOf = (type, qty) => (type === 'entree' ? qty : type === 'sortie' ? -qty : qty);

export async function applyMovement(tx, input, { allowNegative = false } = {}) {
  const { productId, type, qty, reason, date, warehouseId } = input;
  if (!['entree', 'sortie', 'ajustement'].includes(type)) throw badRequest('Type de mouvement invalide.');
  const q = Number(qty);
  if (!Number.isFinite(q) || q === 0) throw badRequest('Quantité invalide.');
  if (type !== 'ajustement' && q < 0) throw badRequest('La quantité doit être positive.');

  const locked = await tx.$queryRaw`SELECT id, stock FROM "Product" WHERE id = ${productId} FOR UPDATE`;
  if (!locked.length) throw notFound('Produit introuvable.');
  const current = Number(locked[0].stock);
  const next = current + deltaOf(type, q);
  if (!allowNegative && next < 0) {
    throw badRequest(`Stock insuffisant : ${current} en stock, ${Math.abs(deltaOf(type, q))} demandé(s).`);
  }

  const d = new Date(`${date}T00:00:00`);
  const number = await nextMovementNumber(tx, d.getFullYear());
  await tx.product.update({ where: { id: productId }, data: { stock: next } });
  const movement = await tx.stockMovement.create({
    data: {
      id: input.id || randomUUID(), number, productId, warehouseId: warehouseId || null,
      type, qty: Math.abs(q) * (type === 'ajustement' && q < 0 ? -1 : 1),
      reason: reason || 'autre', date: d,
      ref: input.ref || null, supplierId: input.supplierId || null, clientId: input.clientId || null,
      unitCost: input.unitCost ?? null, note: input.note || null, stockAfter: next,
    },
  });
  const product = await tx.product.findUnique({ where: { id: productId } });
  return { movement, product };
}

export async function applyDocumentStock(tx, doc, settings) {
  if (doc.stockApplied) return { movements: [], products: [] };
  const kind = doc.type === 'br' ? 'entree' : doc.type === 'bl' ? 'sortie' : null;
  if (!kind) return { movements: [], products: [] };
  const movements = [];
  const products = [];
  for (const line of doc.lines) {
    const product = await tx.product.findFirst({ where: { label: line.label, deletedAt: null } });
    if (!product) continue;
    const res = await applyMovement(tx, {
      productId: product.id, type: kind, qty: line.qty,
      reason: kind === 'entree' ? 'reception' : 'vente',
      date: doc.date.toISOString().slice(0, 10),
      warehouseId: product.warehouseId || settings?.stock?.defaultWarehouseId || null,
      ref: doc.number,
      supplierId: doc.supplierId || product.supplierId || null,
      clientId: doc.clientId || null,
      unitCost: kind === 'entree' ? line.price : undefined,
    }, { allowNegative: false });
    movements.push(res.movement);
    products.push(res.product);
  }
  await tx.document.update({ where: { id: doc.id }, data: { stockApplied: true } });
  return { movements, products };
}
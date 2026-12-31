const iso = (d) => (d ? new Date(d).toISOString().slice(0, 10) : null);
const isoFull = (d) => (d ? new Date(d).toISOString() : null);

export const mapParty = (r) => ({
  id: r.id, name: r.name, contact: r.contact || '', email: r.email || '', phone: r.phone || '',
  city: r.city || '', address: r.address || '', ice: r.ice || '', if: r.taxId || '', rc: r.rc || '',
  ...(r.terms !== undefined ? { terms: r.terms } : {}),
});

export const mapProduct = (r) => ({
  id: r.id, sku: r.sku, label: r.label, category: r.category, unit: r.unit,
  purchasePrice: r.purchasePrice, price: r.price, stock: r.stock, minStock: r.minStock,
  supplierId: r.supplierId, warehouseId: r.warehouseId, location: r.location || '', tvaRate: r.tvaRate,
});

export const mapWarehouse = (r) => ({ id: r.id, name: r.name, address: r.address || '', isDefault: r.isDefault });

export const mapDocument = (r) => ({
  id: r.id, number: r.number, type: r.type, status: r.status,
  clientId: r.clientId || undefined, supplierId: r.supplierId || undefined,
  date: iso(r.date), dueDate: iso(r.dueDate),
  tvaEnabled: r.tvaEnabled, tvaRate: r.tvaRate, notes: r.notes || '',
  sourceDocId: r.sourceDocId || null, convertedToId: r.convertedToId || null,
  paymentMethod: r.paymentMethod || null, reminderCount: r.reminderCount || 0,
  sentAt: iso(r.sentAt), paidAt: iso(r.paidAt), remindedAt: iso(r.remindedAt),
  snoozedUntil: iso(r.snoozedUntil), acceptedAt: iso(r.acceptedAt), confirmedAt: iso(r.confirmedAt),
  receivedAt: iso(r.receivedAt), preparedAt: iso(r.preparedAt), shippedAt: iso(r.shippedAt),
  deliveredAt: iso(r.deliveredAt), validatedAt: iso(r.validatedAt), appliedAt: iso(r.appliedAt),
  lines: (r.lines || []).slice().sort((a, b) => a.sortOrder - b.sortOrder)
    .map((l) => ({ id: l.id, label: l.label, qty: l.qty, price: l.price, remise: l.remise })),
});

export const mapMovement = (r) => ({
  id: r.id, number: r.number, productId: r.productId, warehouseId: r.warehouseId,
  type: r.type, qty: r.qty, reason: r.reason, date: iso(r.date),
  ref: r.ref || null, supplierId: r.supplierId || null, clientId: r.clientId || null,
  unitCost: r.unitCost ?? null, note: r.note || null, stockAfter: r.stockAfter,
});

export const mapTemplate = (r) => ({
  id: r.id, name: r.name, type: r.type, tvaEnabled: r.tvaEnabled, tvaRate: r.tvaRate,
  notes: r.notes || '', lines: r.lines || [],
});

export const mapUser = (r) => ({
  id: r.id, name: r.name, email: r.email, role: r.role, title: r.title || '', phone: r.phone || '',
  status: r.status, createdAt: isoFull(r.createdAt), lastLogin: isoFull(r.lastLogin),
});

export const mapAudit = (r) => ({
  id: r.id, at: isoFull(r.at), userId: r.userId, userName: r.userName,
  action: r.action, detail: r.detail, tone: r.tone,
});

export const mapTrash = (kind, r, mapper) => ({
  id: r.id, kind, item: mapper(r), deletedAt: isoFull(r.deletedAt),
});

export const partyToRow = (b) => ({
  name: b.name, contact: b.contact || null, email: b.email || null, phone: b.phone || null,
  city: b.city || null, address: b.address || null, ice: b.ice || null, taxId: b.if || null, rc: b.rc || null,
  ...(b.terms !== undefined ? { terms: Number(b.terms) || 30 } : {}),
});

export const productToRow = (b) => ({
  sku: b.sku, label: b.label, category: b.category, unit: b.unit || 'pcs',
  purchasePrice: Number(b.purchasePrice) || 0, price: Number(b.price) || 0,
  stock: Number(b.stock) || 0, minStock: Number(b.minStock) || 0, tvaRate: Number(b.tvaRate ?? 20),
  location: b.location || null, supplierId: b.supplierId || null, warehouseId: b.warehouseId || null,
});

export const documentToRow = (b) => ({
  type: b.type, status: b.status || 'brouillon',
  date: new Date(`${b.date}T00:00:00`), dueDate: b.dueDate ? new Date(`${b.dueDate}T00:00:00`) : null,
  tvaEnabled: Boolean(b.tvaEnabled), tvaRate: Number(b.tvaRate ?? 20), notes: b.notes || null,
  clientId: b.clientId || null, supplierId: b.supplierId || null, sourceDocId: b.sourceDocId || null,
});
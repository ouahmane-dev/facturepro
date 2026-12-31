import { z } from 'zod';

export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
  remember: z.boolean().optional(),
});

export const partySchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().min(1),
  contact: z.string().optional().nullable(),
  email: z.string().optional().nullable(),
  phone: z.string().optional().nullable(),
  city: z.string().optional().nullable(),
  address: z.string().optional().nullable(),
  ice: z.string().optional().nullable(),
  if: z.string().optional().nullable(),
  rc: z.string().optional().nullable(),
  terms: z.number().optional(),
});

export const productSchema = z.object({
  id: z.string().uuid().optional(),
  sku: z.string().min(1),
  label: z.string().min(1),
  category: z.string().min(1),
  unit: z.string().optional(),
  purchasePrice: z.number().nonnegative(),
  price: z.number().nonnegative(),
  stock: z.number().optional(),
  minStock: z.number().optional(),
  tvaRate: z.number().optional(),
  location: z.string().optional().nullable(),
  supplierId: z.string().optional().nullable(),
  warehouseId: z.string().optional().nullable(),
});

export const lineSchema = z.object({
  id: z.string().optional(),
  label: z.string().min(1),
  qty: z.number(),
  price: z.number(),
  remise: z.number().min(0).max(100).optional(),
});

export const documentSchema = z.object({
  id: z.string().uuid().optional(),
  number: z.string().optional(),
  type: z.enum(['devis', 'proforma', 'facture', 'bl', 'avoir', 'bc', 'br']),
  status: z.string().optional(),
  clientId: z.string().optional().nullable(),
  supplierId: z.string().optional().nullable(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().nullable(),
  tvaEnabled: z.boolean(),
  tvaRate: z.number(),
  notes: z.string().optional().nullable(),
  sourceDocId: z.string().optional().nullable(),
  lines: z.array(lineSchema).min(1),
});

export const movementSchema = z.object({
  id: z.string().uuid().optional(),
  productId: z.string(),
  warehouseId: z.string().optional().nullable(),
  type: z.enum(['entree', 'sortie', 'ajustement']),
  qty: z.number(),
  reason: z.string(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  ref: z.string().optional().nullable(),
  supplierId: z.string().optional().nullable(),
  clientId: z.string().optional().nullable(),
  unitCost: z.number().optional().nullable(),
  note: z.string().optional().nullable(),
});

export const userSchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().min(1),
  email: z.string().email(),
  role: z.enum(['superadmin', 'admin', 'staff', 'comptable']),
  title: z.string().optional().nullable(),
  phone: z.string().optional().nullable(),
  status: z.enum(['actif', 'suspendu']).optional(),
  password: z.string().min(8).optional(),
});

export const parse = (schema, payload) => {
  const res = schema.safeParse(payload);
  if (!res.success) {
    const first = res.error.issues[0];
    const err = new Error(`${first.path.join('.') || 'champ'} : ${first.message}`);
    err.status = 400;
    err.code = 'validation';
    throw err;
  }
  return res.data;
};
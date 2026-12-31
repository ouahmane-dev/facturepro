import { prisma } from './prisma.js';

export const MODULES = [
  'dashboard', 'devis', 'proforma', 'invoices', 'delivery', 'creditnotes', 'purchases',
  'payments', 'reminders', 'clients', 'suppliers', 'catalog', 'templates', 'reports',
  'tax', 'accounting', 'trash', 'backups', 'settings', 'users', 'roles', 'audit',
];

export const DEFAULT_PERMISSIONS = {
  admin: Object.fromEntries(MODULES.map((m) => [m, ['view', 'create', 'edit', 'delete', 'manage', 'send', 'restore', 'purge']])),
  staff: {
    dashboard: ['view'],
    devis: ['view', 'create', 'edit'],
    proforma: ['view', 'create', 'edit'],
    invoices: ['view', 'create', 'edit'],
    delivery: ['view', 'create', 'edit', 'manage'],
    creditnotes: ['view'],
    purchases: ['view'],
    payments: ['view'],
    reminders: ['view'],
    clients: ['view', 'create', 'edit'],
    suppliers: ['view'],
    catalog: ['view', 'edit'],
    templates: ['view', 'edit'],
    trash: ['view', 'restore'],
  },
  comptable: {
    dashboard: ['view'],
    devis: ['view'], proforma: ['view'], invoices: ['view'], delivery: ['view'],
    creditnotes: ['view', 'create', 'edit', 'manage'],
    purchases: ['view', 'create', 'edit', 'manage'],
    payments: ['view', 'manage'],
    reminders: ['view', 'send'],
    clients: ['view'], suppliers: ['view'], catalog: ['view'], templates: ['view'],
    reports: ['view'], tax: ['view'], accounting: ['view'],
  },
};
DEFAULT_PERMISSIONS.admin.roles = ['view'];

let cache = null;
let cachedAt = 0;
const TTL = 15000;

export async function loadPermissions(force = false) {
  if (!force && cache && Date.now() - cachedAt < TTL) return cache;
  const rows = await prisma.rolePermission.findMany();
  const map = {};
  rows.forEach((r) => {
    map[r.role] = map[r.role] || {};
    map[r.role][r.module] = r.actions;
  });
  cache = map;
  cachedAt = Date.now();
  return map;
}

export const invalidatePermissions = () => { cache = null; cachedAt = 0; };

export async function hasPermission(user, perm) {
  if (!user || user.status !== 'actif') return false;
  if (user.role === 'superadmin') return true;
  const [mod, act] = perm.split('.');
  const perms = await loadPermissions();
  const list = perms[user.role]?.[mod];
  return Array.isArray(list) && list.includes(act);
}
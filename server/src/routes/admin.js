import { randomUUID } from 'node:crypto';
import { prisma } from '../lib/prisma.js';
import { ok, badRequest, forbidden, notFound, conflict } from '../lib/http.js';
import { mapUser, mapAudit } from '../lib/mappers.js';
import { hashPassword } from '../lib/security.js';
import { loadPermissions, invalidatePermissions, DEFAULT_PERMISSIONS, MODULES } from '../lib/permissions.js';
import { parse, userSchema } from '../schemas.js';
import { audit } from '../services/documents.js';
import { trashPatch } from '../lib/crud.js';
import { mapParty, mapDocument, mapProduct } from '../lib/mappers.js';

const activeSupers = () => prisma.user.count({ where: { role: 'superadmin', status: 'actif' } });

export default async function adminRoutes(app) {
  app.get('/users', { preHandler: app.guard('users.view') }, async () => ({
    data: (await prisma.user.findMany({ orderBy: { createdAt: 'asc' } })).map(mapUser),
  }));

  app.post('/users', { preHandler: app.guard('users.manage') }, async (req) => {
    const body = parse(userSchema, req.body);
    if (!body.password) throw badRequest('Mot de passe initial requis (8 caractères minimum).');
    if (body.role === 'superadmin' && req.user.role !== 'superadmin') throw forbidden('Seul un Super Admin peut créer ce rôle.');
    const exists = await prisma.user.findUnique({ where: { email: body.email.toLowerCase() } });
    if (exists) throw conflict('Cet email est déjà utilisé.');
    const row = await prisma.user.create({
      data: {
        id: body.id || randomUUID(), name: body.name, email: body.email.toLowerCase(), role: body.role,
        title: body.title || null, phone: body.phone || null, status: body.status || 'actif',
        passwordHash: await hashPassword(body.password),
      },
    });
    await audit(req.user, 'user_create', `Compte créé : ${row.name} (${row.role})`);
    return ok({ users: [mapUser(row)] });
  });

  app.patch('/users/:id', { preHandler: app.guard('users.manage') }, async (req) => {
    const target = await prisma.user.findUnique({ where: { id: req.params.id } });
    if (!target) throw notFound();
    if (target.role === 'superadmin' && req.user.role !== 'superadmin') throw forbidden('Réservé au Super Admin.');
    const b = req.body || {};
    if (b.role === 'superadmin' && req.user.role !== 'superadmin') throw forbidden('Seul un Super Admin peut attribuer ce rôle.');
    if (b.role && b.role !== target.role && target.id === req.user.id) throw badRequest('Vous ne pouvez pas changer votre propre rôle.');
    if (b.status === 'suspendu' && target.role === 'superadmin' && (await activeSupers()) <= 1) {
      throw badRequest('Impossible de suspendre le dernier Super Admin actif.');
    }
    if (b.email && b.email.toLowerCase() !== target.email) {
      const dup = await prisma.user.findUnique({ where: { email: b.email.toLowerCase() } });
      if (dup) throw conflict('Cet email est déjà utilisé.');
    }
    const row = await prisma.user.update({
      where: { id: target.id },
      data: {
        name: b.name ?? target.name, email: (b.email ?? target.email).toLowerCase(),
        role: b.role ?? target.role, title: b.title ?? target.title,
        phone: b.phone ?? target.phone, status: b.status ?? target.status,
      },
    });
    await audit(req.user, b.role && b.role !== target.role ? 'role_change' : 'user_update', `Compte modifié : ${row.name}`, 'warning');
    return ok({ users: [mapUser(row)] });
  });

  app.delete('/users/:id', { preHandler: app.guard('users.manage') }, async (req) => {
    const target = await prisma.user.findUnique({ where: { id: req.params.id } });
    if (!target) throw notFound();
    if (target.id === req.user.id) throw badRequest('Vous ne pouvez pas supprimer votre propre compte.');
    if (target.role === 'superadmin') {
      if (req.user.role !== 'superadmin') throw forbidden('Réservé au Super Admin.');
      if ((await activeSupers()) <= 1) throw badRequest('Impossible de supprimer le dernier Super Admin actif.');
    }
    await prisma.user.delete({ where: { id: target.id } });
    await audit(req.user, 'user_delete', `Compte supprimé : ${target.name}`, 'danger');
    return ok({ users: [], removedUsers: [target.id] });
  });

  app.post('/users/:id/password', { preHandler: app.guard('users.manage') }, async (req) => {
    const target = await prisma.user.findUnique({ where: { id: req.params.id } });
    if (!target) throw notFound();
    if (target.role === 'superadmin' && req.user.role !== 'superadmin') throw forbidden('Réservé au Super Admin.');
    const pw = req.body?.password || '';
    if (pw.length < 8) throw badRequest('8 caractères minimum.');
    await prisma.user.update({ where: { id: target.id }, data: { passwordHash: await hashPassword(pw) } });
    await audit(req.user, 'password_reset', `Mot de passe réinitialisé pour ${target.name}`, 'warning');
    return ok({});
  });

  app.patch('/profile', { preHandler: app.authenticate }, async (req) => {
    const b = req.body || {};
    const row = await prisma.user.update({
      where: { id: req.user.id },
      data: { name: b.name ?? req.user.name, title: b.title ?? req.user.title, phone: b.phone ?? req.user.phone },
    });
    await audit(req.user, 'profile_update', 'Profil mis à jour');
    return ok({ users: [mapUser(row)] });
  });

  app.post('/profile/password', { preHandler: app.authenticate }, async (req) => {
    const { current, next } = req.body || {};
    const { verifyPassword } = await import('../lib/security.js');
    if (!(await verifyPassword(current || '', req.user.passwordHash))) throw badRequest('Mot de passe actuel incorrect.');
    if ((next || '').length < 8) throw badRequest('Nouveau mot de passe : 8 caractères minimum.');
    await prisma.user.update({ where: { id: req.user.id }, data: { passwordHash: await hashPassword(next) } });
    await audit(req.user, 'password_change', 'Mot de passe modifié');
    return ok({});
  });

  app.get('/roles', { preHandler: app.guard('roles.view') }, async () => ({ data: await loadPermissions(true) }));

  app.patch('/roles/:role', { preHandler: app.guard('roles.manage') }, async (req) => {
    if (req.user.role !== 'superadmin') throw forbidden('Seul un Super Admin peut modifier les permissions.');
    const { role } = req.params;
    if (role === 'superadmin') throw badRequest('Le rôle Super Admin est verrouillé.');
    const { module: mod, action, enabled } = req.body || {};
    if (!MODULES.includes(mod)) throw badRequest('Module inconnu.');
    const existing = await prisma.rolePermission.findUnique({ where: { role_module: { role, module: mod } } });
    const set = new Set(existing?.actions || []);
    if (enabled) set.add(action); else set.delete(action);
    const actions = [...set];
    if (actions.length) {
      await prisma.rolePermission.upsert({
        where: { role_module: { role, module: mod } },
        create: { id: randomUUID(), role, module: mod, actions },
        update: { actions },
      });
    } else if (existing) {
      await prisma.rolePermission.delete({ where: { id: existing.id } });
    }
    invalidatePermissions();
    await audit(req.user, 'permissions_update', `${role} · ${mod}.${action} ${enabled ? 'accordé' : 'retiré'}`, 'warning');
    return ok({ rolePerms: await loadPermissions(true) });
  });

  app.post('/roles/:role/preset', { preHandler: app.guard('roles.manage') }, async (req) => {
    if (req.user.role !== 'superadmin') throw forbidden('Seul un Super Admin peut modifier les permissions.');
    const { role } = req.params;
    if (role === 'superadmin') throw badRequest('Le rôle Super Admin est verrouillé.');
    const preset = req.body?.preset;
    const source = preset === 'reset' ? (DEFAULT_PERMISSIONS[role] || {})
      : Object.fromEntries(MODULES.map((m) => [m, preset === 'full'
        ? ['view', 'create', 'edit', 'delete', 'manage', 'send', 'restore', 'purge'] : ['view']]));
    if (preset === 'full' && role === 'admin') source.roles = ['view'];
    await prisma.$transaction([
      prisma.rolePermission.deleteMany({ where: { role } }),
      prisma.rolePermission.createMany({
        data: Object.entries(source).map(([mod, actions]) => ({ id: randomUUID(), role, module: mod, actions })),
      }),
    ]);
    invalidatePermissions();
    await audit(req.user, 'permissions_update', `Préréglage « ${preset} » appliqué à ${role}`, 'warning');
    return ok({ rolePerms: await loadPermissions(true) });
  });

  app.get('/audit', { preHandler: app.guard('audit.view') }, async () => ({
    data: (await prisma.auditLog.findMany({ orderBy: { at: 'desc' }, take: 250 })).map(mapAudit),
  }));

  app.delete('/audit', { preHandler: app.guard('audit.view') }, async (req) => {
    if (req.user.role !== 'superadmin') throw forbidden('Réservé au Super Admin.');
    await prisma.auditLog.deleteMany({});
    await audit(req.user, 'audit_clear', 'Journal purgé', 'danger');
    return ok({ audit: [], clearAudit: true });
  });

  app.post('/trash/restore', { preHandler: app.guard('trash.restore') }, async (req) => {
    const ids = req.body?.ids || [];
    const now = { deletedAt: null };
    await prisma.$transaction([
      prisma.document.updateMany({ where: { id: { in: ids } }, data: now }),
      prisma.client.updateMany({ where: { id: { in: ids } }, data: now }),
      prisma.supplier.updateMany({ where: { id: { in: ids } }, data: now }),
      prisma.product.updateMany({ where: { id: { in: ids } }, data: now }),
    ]);
    const [documents, clients, suppliers, catalog] = await Promise.all([
      prisma.document.findMany({ where: { id: { in: ids } }, include: { lines: true } }),
      prisma.client.findMany({ where: { id: { in: ids } } }),
      prisma.supplier.findMany({ where: { id: { in: ids } } }),
      prisma.product.findMany({ where: { id: { in: ids } } }),
    ]);
    await audit(req.user, 'trash_restore', `${ids.length} élément(s) restauré(s)`, 'success');
    return ok({
      documents: documents.map(mapDocument), clients: clients.map(mapParty),
      suppliers: suppliers.map(mapParty), catalog: catalog.map(mapProduct),
      trash: (await trashPatch()).trash,
    });
  });

  app.post('/trash/purge', { preHandler: app.guard('trash.purge') }, async (req) => {
    const ids = req.body?.ids;
    const where = Array.isArray(ids) && ids.length ? { id: { in: ids } } : {};
    await prisma.$transaction([
      prisma.document.deleteMany({ where: { ...where, deletedAt: { not: null } } }),
      prisma.client.deleteMany({ where: { ...where, deletedAt: { not: null } } }),
      prisma.supplier.deleteMany({ where: { ...where, deletedAt: { not: null } } }),
      prisma.product.deleteMany({ where: { ...where, deletedAt: { not: null } } }),
    ]);
    await audit(req.user, 'trash_purge', 'Corbeille purgée', 'danger');
    return ok(await trashPatch());
  });

  app.patch('/settings', { preHandler: app.guard('settings.edit') }, async (req) => {
    const current = await prisma.setting.findUnique({ where: { key: 'app' } });
    const value = { ...(current?.value || {}), ...(req.body || {}) };
    await prisma.setting.upsert({ where: { key: 'app' }, create: { key: 'app', value }, update: { value } });
    await audit(req.user, 'settings_update', 'Paramètres enregistrés', 'warning');
    return ok({ settings: value });
  });
}
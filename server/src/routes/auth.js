import { prisma } from '../lib/prisma.js';
import { unauthorized } from '../lib/http.js';
import { verifyPassword, SESSION_COOKIE, SHORT_TTL, LONG_TTL, cookieOptions } from '../lib/security.js';
import { env } from '../env.js';
import { mapUser } from '../lib/mappers.js';
import { audit } from '../services/documents.js';
import { loginSchema, parse } from '../schemas.js';

export default async function authRoutes(app) {
  app.post('/auth/login', {
    config: { rateLimit: { max: 8, timeWindow: '1 minute' } },
  }, async (req, reply) => {
    const body = parse(loginSchema, req.body);
    const user = await prisma.user.findUnique({ where: { email: body.email.trim().toLowerCase() } });
    if (!user || !(await verifyPassword(body.password, user.passwordHash))) {
      await audit(user, 'login_failed', `Tentative de connexion pour « ${body.email} »`, 'danger');
      throw unauthorized('Email ou mot de passe incorrect.');
    }
    if (user.status !== 'actif') {
      await audit(user, 'login_failed', `Compte suspendu : ${user.email}`, 'danger');
      throw unauthorized('Ce compte est suspendu. Contactez un administrateur.');
    }
    const ttl = body.remember ? LONG_TTL : SHORT_TTL;
    const token = app.jwt.sign({ sub: user.id, role: user.role }, { expiresIn: ttl });
    reply.setCookie(SESSION_COOKIE, token, cookieOptions(env.cookieSecure, ttl));
    await prisma.user.update({ where: { id: user.id }, data: { lastLogin: new Date() } });
    await audit(user, 'login', body.remember ? 'Connexion (session 30 jours)' : 'Connexion (session 12 h)', 'success');
    return { ok: true, user: mapUser(user), expiresAt: Date.now() + ttl * 1000, remember: Boolean(body.remember) };
  });

  app.post('/auth/logout', async (req, reply) => {
    const token = req.cookies?.[SESSION_COOKIE];
    if (token) {
      try {
        const payload = app.jwt.verify(token);
        const user = await prisma.user.findUnique({ where: { id: payload.sub } });
        if (user) await audit(user, 'logout', 'Déconnexion', 'neutral');
      } catch { /* session déjà invalide */ }
    }
    reply.clearCookie(SESSION_COOKIE, { path: '/' });
    return { ok: true };
  });

  app.get('/auth/me', { preHandler: app.authenticate }, async (req) => ({ ok: true, user: mapUser(req.user) }));

  app.post('/auth/refresh', { preHandler: app.authenticate }, async (req, reply) => {
    const ttl = LONG_TTL;
    const token = app.jwt.sign({ sub: req.user.id, role: req.user.role }, { expiresIn: ttl });
    reply.setCookie(SESSION_COOKIE, token, cookieOptions(env.cookieSecure, ttl));
    return { ok: true, expiresAt: Date.now() + ttl * 1000 };
  });
}
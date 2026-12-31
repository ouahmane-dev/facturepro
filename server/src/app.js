import Fastify from 'fastify';
import cors from '@fastify/cors';
import cookie from '@fastify/cookie';
import jwt from '@fastify/jwt';
import rateLimit from '@fastify/rate-limit';
import { env } from './env.js';
import { HttpError } from './lib/http.js';
import authPlugin from './plugins/auth.js';
import guardPlugin from './plugins/guard.js';
import authRoutes from './routes/auth.js';
import bootstrapRoutes from './routes/bootstrap.js';
import directoryRoutes from './routes/directory.js';
import documentRoutes from './routes/documents.js';
import movementRoutes from './routes/movements.js';
import paymentRoutes from './routes/payments.js';
import templateRoutes from './routes/templates.js';
import adminRoutes from './routes/admin.js';
import dataRoutes from './routes/data.js';

export async function buildApp() {
  const app = Fastify({ logger: { level: env.nodeEnv === 'development' ? 'info' : 'warn' }, bodyLimit: 8 * 1024 * 1024 });

  await app.register(cors, { origin: env.corsOrigin, credentials: true, methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'] });
  await app.register(cookie);
  await app.register(jwt, { secret: env.jwtSecret, cookie: { cookieName: 'fp_session', signed: false } });
  await app.register(rateLimit, { global: false, max: 300, timeWindow: '1 minute' });
  await app.register(authPlugin);
  await app.register(guardPlugin);

  app.setErrorHandler((err, req, reply) => {
    if (err instanceof HttpError || err.status) {
      return reply.code(err.status || 400).send({ ok: false, error: err.message, code: err.code || 'error' });
    }
    if (err.code === 'P2002') {
      return reply.code(409).send({ ok: false, error: 'Cette valeur existe déjà (doublon).', code: 'unique' });
    }
    if (err.code === 'P2025') {
      return reply.code(404).send({ ok: false, error: 'Ressource introuvable.', code: 'not_found' });
    }
    req.log.error(err);
    return reply.code(500).send({ ok: false, error: 'Erreur serveur inattendue.', code: 'server_error' });
  });

  app.get('/health', async () => ({ ok: true, service: 'facturepro-api', time: new Date().toISOString() }));

  await app.register(authRoutes);
  await app.register(bootstrapRoutes);
  await app.register(directoryRoutes);
  await app.register(documentRoutes);
  await app.register(movementRoutes);
  await app.register(paymentRoutes);
  await app.register(templateRoutes);
  await app.register(adminRoutes);
  await app.register(dataRoutes);

  return app;
}
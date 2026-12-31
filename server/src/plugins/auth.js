import fp from 'fastify-plugin';
import { prisma } from '../lib/prisma.js';
import { unauthorized } from '../lib/http.js';
import { SESSION_COOKIE } from '../lib/security.js';

async function authPlugin(app) {
  // app.decorateRequest('user', null);

  app.decorate('authenticate', async (req) => {
    const token = req.cookies?.[SESSION_COOKIE];
    if (!token) throw unauthorized();
    let payload;
    try { payload = app.jwt.verify(token); } catch { throw unauthorized('Session expirée — reconnectez-vous.'); }
    const user = await prisma.user.findUnique({ where: { id: payload.sub } });
    if (!user) throw unauthorized();
    if (user.status !== 'actif') throw unauthorized('Ce compte est suspendu.');
    req.user = user;
  });
}

export default fp(authPlugin, { name: 'fp-auth' });
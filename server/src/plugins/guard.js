import fp from 'fastify-plugin';
import { forbidden } from '../lib/http.js';
import { hasPermission } from '../lib/permissions.js';

async function guardPlugin(app) {
  app.decorate('guard', (perm) => async (req) => {
    await app.authenticate(req);
    if (!(await hasPermission(req.user, perm))) throw forbidden();
  });
}

export default fp(guardPlugin, { name: 'fp-guard', dependencies: ['fp-auth'] });
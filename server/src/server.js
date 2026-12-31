import { buildApp } from './app.js';
import { env } from './env.js';
import { prisma } from './lib/prisma.js';

const start = async () => {
  const app = await buildApp();
  try {
    await prisma.$connect();
    await app.listen({ port: env.port, host: env.host });
    app.log.info(`FacturePro API prête sur http://${env.host}:${env.port}`);
  } catch (err) {
    app.log.error(err);
    process.exit(1);
  }
};

const shutdown = async () => { await prisma.$disconnect(); process.exit(0); };
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

start();
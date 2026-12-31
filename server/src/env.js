import 'dotenv/config';

const required = (key, fallback) => {
  const v = process.env[key] ?? fallback;
  if (v === undefined) throw new Error(`Variable d'environnement manquante : ${key}`);
  return v;
};

export const env = {
  port: Number(process.env.PORT || 4000),
  host: process.env.HOST || '0.0.0.0',
  jwtSecret: required('JWT_SECRET', 'dev-secret-change-me-in-production'),
  corsOrigin: (process.env.CORS_ORIGIN || 'http://localhost:3000').split(',').map((s) => s.trim()),
  cookieSecure: process.env.COOKIE_SECURE === 'true',
  nodeEnv: process.env.NODE_ENV || 'development',
  seedAdminEmail: process.env.SEED_ADMIN_EMAIL || 'mustapha@mouahmane.com',
  seedAdminPassword: process.env.SEED_ADMIN_PASSWORD || 'ChangeMe!2026',
};
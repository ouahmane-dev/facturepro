import { PrismaClient } from '@prisma/client';

export const prisma = new PrismaClient({
  log: process.env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
});

export const TX = { maxWait: 5000, timeout: 15000, isolationLevel: 'ReadCommitted' };
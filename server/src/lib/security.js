import bcrypt from 'bcryptjs';

export const hashPassword = (plain) => bcrypt.hash(plain, 12);
export const verifyPassword = (plain, hash) => bcrypt.compare(plain, hash);

export const SESSION_COOKIE = 'fp_session';
export const SHORT_TTL = 12 * 3600;
export const LONG_TTL = 30 * 24 * 3600;

export const cookieOptions = (secure, maxAge) => ({
  path: '/',
  httpOnly: true,
  sameSite: secure ? 'none' : 'lax',
  secure,
  maxAge,
});
import crypto from 'crypto';
import { cookies, headers } from 'next/headers';
import type { SessionUser, UserRole } from './types';

const COOKIE_NAME = 'mobily_session';
const SESSION_TTL_SEC = 60 * 60 * 24 * 7; // 7 days

function getSecret(): string {
  return process.env.SESSION_SECRET || 'mobily-dev-fallback-secret-change-in-production-2026';
}

function sign(payloadB64: string): string {
  return crypto.createHmac('sha256', getSecret()).update(payloadB64).digest('base64url');
}

export function createSessionToken(user: SessionUser): string {
  const exp = Math.floor(Date.now() / 1000) + SESSION_TTL_SEC;
  const payloadB64 = Buffer.from(JSON.stringify({ user, exp }), 'utf8').toString('base64url');
  return `${payloadB64}.${sign(payloadB64)}`;
}

export function verifySessionToken(token: string | undefined): SessionUser | null {
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payloadB64, sig] = parts;
  const expected = sign(payloadB64);
  try {
    if (sig.length !== expected.length) return null;
    if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
    const decoded = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as {
      user?: SessionUser;
      exp?: number;
    };
    if (!decoded.user || !decoded.exp || decoded.exp < Math.floor(Date.now() / 1000)) return null;
    return decoded.user;
  } catch {
    return null;
  }
}

export async function getSessionUser(): Promise<SessionUser | null> {
  const store = await cookies();
  return verifySessionToken(store.get(COOKIE_NAME)?.value);
}

export async function setSessionCookie(user: SessionUser): Promise<void> {
  const store = await cookies();
  const hdrs = await headers();
  const proto = hdrs.get('x-forwarded-proto') || '';
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || '';
  const isHttps = proto === 'https' || appUrl.startsWith('https://');
  store.set(COOKIE_NAME, createSessionToken(user), {
    httpOnly: true,
    sameSite: 'lax',
    secure: isHttps,
    path: '/',
    maxAge: SESSION_TTL_SEC,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const store = await cookies();
  store.delete(COOKIE_NAME);
}

export function authenticateDemoCredentials(email: string, password: string): SessionUser | null {
  const cleanEmail = email.trim().toLowerCase();
  const adminEmail = (process.env.ADMIN_EMAIL || 'admin@smartphone.ly').toLowerCase();
  const adminPass = process.env.ADMIN_PASSWORD || 'Admin@2026';
  const staffEmail = (process.env.STAFF_EMAIL || 'staff@smartphone.ly').toLowerCase();
  const staffPass = process.env.STAFF_PASSWORD || 'Staff@2026';

  const safeEq = (a: string, b: string) =>
    a.length === b.length && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));

  if ((cleanEmail === adminEmail || cleanEmail === 'admin@mobily.ly') && safeEq(password, adminPass)) {
    return { id: 'usr-admin', email: adminEmail, fullName: 'المدير العام', phone: '0910000001', role: 'admin' };
  }
  if ((cleanEmail === staffEmail || cleanEmail === 'staff@mobily.ly') && safeEq(password, staffPass)) {
    return { id: 'usr-staff', email: staffEmail, fullName: 'موظف المبيعات والدعم', phone: '0910000002', role: 'staff' };
  }
  if ((cleanEmail === 'customer@smartphone.ly' || cleanEmail === 'customer@mobily.ly') && safeEq(password, 'Customer@2026')) {
    return { id: 'usr-cust-1', email: 'customer@smartphone.ly', fullName: 'طارق المصراتي', phone: '0911234567', role: 'customer' };
  }
  return null;
}

export function hasRole(user: SessionUser | null, allowed: UserRole[]): boolean {
  return Boolean(user && allowed.includes(user.role));
}

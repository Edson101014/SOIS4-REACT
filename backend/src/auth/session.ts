import { createHash, randomBytes } from 'node:crypto';
import type { CookieOptions, Request } from 'express';
import type { RowDataPacket } from 'mysql2';
import { config } from '../config/env.ts';
import { db } from '../db/pool.ts';

const sessionLifetimeSeconds = 8 * 60 * 60;
export const brands = ['SONY/GMA', 'JBL', 'YAMAHA', 'BEKO'] as const;
export type Brand = typeof brands[number];

export const sessionCookie = config.secureAuthCookie ? '__Host-sois4_session' : 'sois4_session';
export const cookieOptions: CookieOptions = {
  httpOnly: true,
  sameSite: 'strict',
  secure: config.secureAuthCookie,
  path: '/',
};

export type SignedInUser = {
  employeeCode: string;
  displayName: string;
  canUseCounter: boolean;
};

interface SessionRow extends RowDataPacket {
  employeeCode: string;
  displayName: string;
  canUseCounter: 0 | 1;
  brand: Brand | null;
}

function tokenHash(token: string) {
  return createHash('sha256').update(token).digest();
}

export function isBrand(value: unknown): value is Brand {
  return brands.some((brand) => brand === value);
}

export function readSessionToken(request: Request) {
  const name = sessionCookie + '=';
  const entry = request.headers.cookie?.split(';').map((part) => part.trim())
    .find((part) => part.startsWith(name));
  const token = entry?.slice(name.length);
  return token && /^[A-Za-z0-9_-]{43}$/.test(token) ? token : undefined;
}

export async function createSession(userId: number) {
  const token = randomBytes(32).toString('base64url');

  await db.execute('DELETE FROM auth_sessions WHERE expires_at <= UTC_TIMESTAMP()');
  await db.execute(
    'INSERT INTO auth_sessions (token_hash, user_id, expires_at) VALUES (?, ?, TIMESTAMPADD(SECOND, ?, UTC_TIMESTAMP()))',
    [tokenHash(token), userId, sessionLifetimeSeconds],
  );

  return { token, maxAge: sessionLifetimeSeconds * 1000 };
}

export async function findSession(token: string) {
  const [rows] = await db.execute<SessionRow[]>(
    'SELECT u.employee_code AS employeeCode, u.display_name AS displayName, u.can_use_counter AS canUseCounter, s.brand ' +
    'FROM auth_sessions AS s JOIN users AS u ON u.id = s.user_id ' +
    'WHERE s.token_hash = ? AND s.expires_at > UTC_TIMESTAMP()',
    [tokenHash(token)],
  );

  const row = rows[0];
  return row ? { user: { employeeCode: row.employeeCode, displayName: row.displayName, canUseCounter: row.canUseCounter === 1 }, brand: row.brand } : undefined;
}

export async function updateSessionBrand(token: string, brand: Brand | null) {
  await db.execute(
    'UPDATE auth_sessions SET brand = ? WHERE token_hash = ? AND expires_at > UTC_TIMESTAMP()',
    [brand, tokenHash(token)],
  );
  return findSession(token);
}

export async function revokeSession(token: string | undefined) {
  if (token) await db.execute('DELETE FROM auth_sessions WHERE token_hash = ?', [tokenHash(token)]);
}

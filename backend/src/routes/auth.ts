import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import type { RowDataPacket } from 'mysql2';
import { isValidEmployeeCode, normalizeEmployeeCode } from '../auth/employee-code.ts';
import { verifyPassword } from '../auth/password.ts';
import {
  cookieOptions, createSession, findSession, isBrand, readSessionToken, revokeSession, sessionCookie, updateSessionBrand,
} from '../auth/session.ts';
import type { SignedInUser } from '../auth/session.ts';
import { db } from '../db/pool.ts';
import { requireJson } from '../http/require-json.ts';

interface LoginRow extends RowDataPacket, Omit<SignedInUser, 'canUseCounter'> {
  canUseCounter: 0 | 1;
  id: number;
  passwordHash: string;
}

export const authRouter = Router();

authRouter.use((_request, response, next) => {
  response.set('Cache-Control', 'no-store');
  next();
});

const limitLogin = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Too many sign-in attempts. Try again in 15 minutes.' },
});

authRouter.post('/login', requireJson, limitLogin, async (request, response) => {
  const body: unknown = request.body;
  const credentials = typeof body === 'object' && body !== null ? body : {};
  const employeeCode = 'employeeCode' in credentials && typeof credentials.employeeCode === 'string'
    ? normalizeEmployeeCode(credentials.employeeCode)
    : '';
  const password = 'password' in credentials && typeof credentials.password === 'string'
    ? credentials.password
    : '';

  if (!isValidEmployeeCode(employeeCode) || !password || password.length > 256) {
    response.status(400).json({ error: 'Enter a valid employee code and password.' });
    return;
  }

  const [rows] = await db.execute<LoginRow[]>(
    'SELECT id, employee_code AS employeeCode, display_name AS displayName, can_use_counter AS canUseCounter, password_hash AS passwordHash ' +
    'FROM users WHERE employee_code = ?',
    [employeeCode],
  );
  const user = rows[0];
  const passwordMatches = await verifyPassword(password, user?.passwordHash);

  if (!user || !passwordMatches) {
    response.status(401).json({ error: 'The employee code or password is incorrect.' });
    return;
  }

  await revokeSession(readSessionToken(request));
  const { token, maxAge } = await createSession(user.id);

  response.cookie(sessionCookie, token, { ...cookieOptions, maxAge })
    .json({ user: { employeeCode: user.employeeCode, displayName: user.displayName, canUseCounter: user.canUseCounter === 1 }, brand: null });
});

authRouter.get('/session', async (request, response) => {
  const token = readSessionToken(request);
  const session = token ? await findSession(token) : undefined;

  if (!session) {
    if (token) response.clearCookie(sessionCookie, cookieOptions);
    response.status(401).json({ error: 'Sign in to continue.' });
    return;
  }

  response.json(session);
});

authRouter.put('/brand', requireJson, async (request, response) => {
  const token = readSessionToken(request);
  if (!token) {
    response.status(401).json({ error: 'Sign in to continue.' });
    return;
  }

  const body: unknown = request.body;
  const brand = typeof body === 'object' && body !== null && 'brand' in body ? body.brand : undefined;
  if (brand !== null && !isBrand(brand)) {
    response.status(400).json({ error: 'Choose one of the four available brands.' });
    return;
  }

  const session = await updateSessionBrand(token, brand);
  if (!session) {
    response.clearCookie(sessionCookie, cookieOptions).status(401).json({ error: 'Sign in to continue.' });
    return;
  }

  response.json(session);
});

authRouter.post('/logout', requireJson, async (request, response) => {
  await revokeSession(readSessionToken(request));
  response.clearCookie(sessionCookie, cookieOptions).status(204).end();
});

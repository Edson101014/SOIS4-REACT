import { randomBytes } from 'node:crypto';
import { isValidEmployeeCode, normalizeEmployeeCode } from '../auth/employee-code.ts';
import { hashPassword } from '../auth/password.ts';
import { db } from '../db/pool.ts';

const employeeCode = normalizeEmployeeCode(process.argv[2] ?? '');
const displayName = (process.argv[3] ?? '').trim();
const canUseCounter = process.argv[4] === '--counter';

try {
  if (!isValidEmployeeCode(employeeCode) || !displayName || displayName.length > 100) {
    throw new Error('Provide an employee code with 1–32 letters, digits, hyphens, or underscores and a display name up to 100 characters.');
  }

  const password = randomBytes(24).toString('base64url');
  const passwordHash = await hashPassword(password);

  await db.execute('INSERT INTO users (employee_code, display_name, password_hash, can_use_counter) VALUES (?, ?, ?, ?)', [
    employeeCode,
    displayName,
    passwordHash,
    canUseCounter,
  ]);

  console.log(JSON.stringify({ employeeCode, password }));
} catch (error) {
  const duplicate = typeof error === 'object' && error && 'code' in error && error.code === 'ER_DUP_ENTRY';
  const message = duplicate ? 'That employee code is already registered.' : error instanceof Error ? error.message : 'Unknown error.';
  console.error('Could not create the user. ' + message);
  process.exitCode = 1;
} finally {
  await db.end();
}

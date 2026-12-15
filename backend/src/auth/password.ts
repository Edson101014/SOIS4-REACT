import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';

const scryptOptions = { N: 2 ** 15, r: 8, p: 3, maxmem: 64 * 1024 * 1024 };
const hashFormat = /^scrypt-v1:([a-f0-9]{32}):([a-f0-9]{64})$/;

function deriveKey(password: string, salt: Buffer) {
  return new Promise<Buffer>((resolve, reject) => {
    scrypt(password, salt, 32, scryptOptions, (error, key) => {
      if (error) reject(error);
      else resolve(key);
    });
  });
}

export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  const key = await deriveKey(password, salt);
  return ['scrypt-v1', salt.toString('hex'), key.toString('hex')].join(':');
}

export async function verifyPassword(password: string, hash?: string) {
  const match = hashFormat.exec(hash ?? '');
  const salt = match?.[1] ? Buffer.from(match[1], 'hex') : Buffer.alloc(16);
  const expected = match?.[2] ? Buffer.from(match[2], 'hex') : Buffer.alloc(32);
  const matches = timingSafeEqual(await deriveKey(password, salt), expected);
  return match !== null && matches;
}

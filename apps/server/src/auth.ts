import { createHash, createHmac, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { env, paths } from './env';

const TOKEN_TTL_MS = 30 * 24 * 60 * 60 * 1000;

let secret: Buffer | null = null;

function getSecret(): Buffer {
  if (!secret) {
    if (existsSync(paths.secret)) {
      secret = Buffer.from(readFileSync(paths.secret, 'utf8').trim(), 'hex');
    } else {
      secret = randomBytes(32);
      writeFileSync(paths.secret, secret.toString('hex'), { mode: 0o600 });
    }
  }
  return secret;
}

/** New secret: every admin token issued so far stops working (used when the PIN changes). */
export function rotateSecret(): void {
  secret = randomBytes(32);
  writeFileSync(paths.secret, secret.toString('hex'), { mode: 0o600 });
}

const sign = (payload: string) => createHmac('sha256', getSecret()).update(payload).digest('base64url');

export function issueAdminToken(now = Date.now()): string {
  const payload = `admin.${now}`;
  return `${payload}.${sign(payload)}`;
}

export function verifyAdminToken(token: unknown, now = Date.now()): boolean {
  if (typeof token !== 'string') return false;
  const parts = token.split('.');
  if (parts.length !== 3 || parts[0] !== 'admin') return false;
  const issued = Number(parts[1]);
  if (!Number.isFinite(issued) || now - issued > TOKEN_TTL_MS) return false;
  const expected = Buffer.from(sign(`${parts[0]}.${parts[1]}`));
  const given = Buffer.from(parts[2]!);
  return expected.length === given.length && timingSafeEqual(expected, given);
}

// --- PIN -------------------------------------------------------------------

/** A PIN hash stored in the settings table overrides ADMIN_PIN from .env. */
let storedPinHash: string | null = null;

export function setStoredPinHash(hash: string | null): void {
  storedPinHash = hash;
}

export function hashPin(pin: string): string {
  const salt = randomBytes(16);
  return `${salt.toString('hex')}:${scryptSync(pin, salt, 32).toString('hex')}`;
}

function verifyHash(pin: string, stored: string): boolean {
  const [saltHex, hashHex] = stored.split(':');
  if (!saltHex || !hashHex) return false;
  const actual = scryptSync(pin, Buffer.from(saltHex, 'hex'), 32);
  const expected = Buffer.from(hashHex, 'hex');
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

export function checkPin(pin: string): boolean {
  if (storedPinHash) return verifyHash(pin, storedPinHash);
  const a = createHash('sha256').update(pin).digest();
  const b = createHash('sha256').update(env.adminPin).digest();
  return timingSafeEqual(a, b);
}

// --- Rate limiting -----------------------------------------------------------

const WINDOW_MS = 60_000;
const MAX_FAILURES = 5;
const failures = new Map<string, number[]>();

export function isRateLimited(ip: string, now = Date.now()): boolean {
  const recent = (failures.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  failures.set(ip, recent);
  return recent.length >= MAX_FAILURES;
}

export function recordFailure(ip: string, now = Date.now()): void {
  failures.set(ip, [...(failures.get(ip) ?? []), now]);
}

export function clearFailures(ip: string): void {
  failures.delete(ip);
}

// --- Player tokens -------------------------------------------------------------

export function newPlayerToken(): { token: string; hash: string } {
  const token = randomBytes(24).toString('base64url');
  return { token, hash: hashToken(token) };
}

export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

import { existsSync, mkdirSync } from 'node:fs';
import { dirname, isAbsolute, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

/** apps/server (one level above src/ in dev and dist/ in production). */
export const SERVER_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const REPO_ROOT = resolve(SERVER_ROOT, '..', '..');
export const CLIENT_DIST = join(REPO_ROOT, 'apps', 'client', 'dist');
export const MIGRATIONS_DIR = join(SERVER_ROOT, 'drizzle');
export const IS_DEV = import.meta.url.endsWith('.ts');

// Load the root .env (Node's built-in loader; real environment variables win).
const envFile = join(REPO_ROOT, '.env');
if (existsSync(envFile)) {
  const before = { ...process.env };
  process.loadEnvFile(envFile);
  Object.assign(process.env, before);
}

export const DEFAULT_PIN = '1234';

function resolveDataDir(raw: string | undefined): string {
  const dir = raw?.trim() || './data';
  return isAbsolute(dir) ? dir : resolve(SERVER_ROOT, dir);
}

/** PUBLIC_URL without a trailing slash; https:// is assumed when the scheme is missing. */
export function resolvePublicUrl(raw: string | undefined): string | null {
  const url = raw?.trim().replace(/\/+$/, '');
  if (!url) return null;
  return /^https?:\/\//i.test(url) ? url : `https://${url}`;
}

export const env = {
  port: Number(process.env.PORT) || 3000,
  adminPin: process.env.ADMIN_PIN?.trim() || DEFAULT_PIN,
  dataDir: resolveDataDir(process.env.DATA_DIR),
  /** Address players use from outside the LAN (e.g. a tunnel); replaces the LAN address in the QR code. */
  publicUrl: resolvePublicUrl(process.env.PUBLIC_URL),
  /** TUNNEL=1: start a Cloudflare quick tunnel and use its address as publicUrl (the start scripts set it). */
  tunnel: process.env.TUNNEL?.trim() === '1',
  /** Port the browser uses (Vite in dev). Only used for printed URLs. */
  clientPort: IS_DEV ? Number(process.env.CLIENT_PORT) || 5173 : Number(process.env.PORT) || 3000,
};

export const paths = {
  db: join(env.dataDir, 'game.db'),
  uploads: join(env.dataDir, 'uploads'),
  secret: join(env.dataDir, 'secret.key'),
  tmp: join(env.dataDir, 'tmp'),
};

export function ensureDataDirs(): void {
  for (const dir of [env.dataDir, paths.uploads, paths.tmp]) mkdirSync(dir, { recursive: true });
}

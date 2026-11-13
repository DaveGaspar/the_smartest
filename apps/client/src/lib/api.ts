import type { FieldError, I18nMessage } from '@smartest/shared';

const TOKEN_KEY = 'smartest.admin.token';

export function getAdminToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setAdminToken(token: string | null): void {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    /* private mode */
  }
}

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly error: I18nMessage,
    public readonly fields: FieldError[] = [],
  ) {
    super(error.key);
  }
}

type Listener = () => void;
const unauthorizedListeners = new Set<Listener>();
export function onUnauthorized(fn: Listener): () => void {
  unauthorizedListeners.add(fn);
  return () => unauthorizedListeners.delete(fn);
}

export async function api<T = unknown>(path: string, init: RequestInit & { json?: unknown } = {}): Promise<T> {
  const headers = new Headers(init.headers);
  const token = getAdminToken();
  if (token) headers.set('Authorization', `Bearer ${token}`);
  let body = init.body;
  if (init.json !== undefined) {
    headers.set('Content-Type', 'application/json');
    body = JSON.stringify(init.json);
  }
  let res: Response;
  try {
    res = await fetch(path, { ...init, headers, body });
  } catch {
    throw new ApiError(0, { key: 'errors.network' });
  }
  if (res.status === 401 && token) unauthorizedListeners.forEach((fn) => fn());
  const isJson = res.headers.get('content-type')?.includes('application/json');
  const data = isJson ? await res.json() : null;
  if (!res.ok) {
    const err = (data?.error as I18nMessage | undefined) ?? { key: 'errors.server' };
    throw new ApiError(res.status, err, (data?.fields as FieldError[] | undefined) ?? []);
  }
  return data as T;
}

/** URL for an admin-only download (token in the query string). */
export function downloadUrl(path: string): string {
  const token = getAdminToken();
  const sep = path.includes('?') ? '&' : '?';
  return token ? `${path}${sep}token=${encodeURIComponent(token)}` : path;
}

export function mediaUrl(file: string | null | undefined): string | null {
  return file ? `/uploads/${encodeURIComponent(file)}` : null;
}

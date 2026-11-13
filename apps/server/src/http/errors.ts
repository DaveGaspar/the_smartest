import type { NextFunction, Request, Response } from 'express';
import { verifyAdminToken } from '../auth';

export class HttpError extends Error {
  constructor(
    public readonly status: number,
    public readonly key: string,
    public readonly params?: Record<string, string | number>,
  ) {
    super(key);
  }
}

/** Requires `Authorization: Bearer <admin token>` (or `?token=` for downloads). */
export function requireAdmin(req: Request, _res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  const token = header?.startsWith('Bearer ') ? header.slice(7) : (req.query.token as string | undefined);
  if (!verifyAdminToken(token)) return next(new HttpError(401, 'errors.unauthorized'));
  next();
}

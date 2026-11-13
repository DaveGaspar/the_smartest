import { Router } from 'express';
import { z } from 'zod';
import { checkPin, clearFailures, isRateLimited, issueAdminToken, recordFailure } from '../auth';
import { HttpError, requireAdmin } from './errors';

const loginSchema = z.object({ pin: z.string().min(1).max(64) });

export function authRouter(): Router {
  const r = Router();

  r.post('/login', (req, res) => {
    const ip = req.ip ?? 'unknown';
    if (isRateLimited(ip)) throw new HttpError(429, 'errors.tooManyAttempts');
    const { pin } = loginSchema.parse(req.body);
    if (!checkPin(pin)) {
      recordFailure(ip);
      throw new HttpError(401, 'errors.wrongPin');
    }
    clearFailures(ip);
    res.json({ token: issueAdminToken() });
  });

  r.get('/check', requireAdmin, (_req, res) => {
    res.json({ ok: true });
  });

  return r;
}

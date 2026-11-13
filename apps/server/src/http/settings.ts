import { settingsSchema } from '@smartest/shared';
import { Router } from 'express';
import { z } from 'zod';
import { checkPin, hashPin, issueAdminToken, rotateSecret, setStoredPinHash } from '../auth';
import type { Services } from '../services';
import { HttpError, requireAdmin } from './errors';

const pinSchema = z.object({
  current: z.string().min(1),
  next: z.string().regex(/^\d{4,12}$/, 'errors.pinFormat'),
});

export function settingsRouter(svc: Services): Router {
  const r = Router();
  r.use(requireAdmin);

  r.get('/', (_req, res) => {
    res.json(svc.repo.getGameSettings());
  });

  r.put('/', (req, res) => {
    const s = settingsSchema.parse(req.body);
    svc.repo.setSetting('game', s);
    res.json(s);
  });

  /** Change the admin PIN. Every other admin session is signed out. */
  r.post('/pin', (req, res) => {
    const { current, next } = pinSchema.parse(req.body);
    if (!checkPin(current)) throw new HttpError(403, 'errors.wrongPin');
    const hash = hashPin(next);
    svc.repo.setSetting('adminPinHash', hash);
    setStoredPinHash(hash);
    rotateSecret();
    res.json({ token: issueAdminToken() });
  });

  return r;
}

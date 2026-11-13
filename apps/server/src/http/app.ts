import { existsSync } from 'node:fs';
import { join } from 'node:path';
import express, { type NextFunction, type Request, type Response } from 'express';
import { ZodError } from 'zod';
import { toFieldErrors } from '@smartest/shared';
import { CLIENT_DIST, IS_DEV, paths } from '../env';
import type { Orchestrator } from '../game/orchestrator';
import { authRouter } from './auth';
import { HttpError } from './errors';
import { gameRouter } from './game';

export function createApp(game: Orchestrator) {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 'loopback');
  app.use(express.json({ limit: '5mb' }));

  app.use('/api/admin', authRouter());
  app.use('/api/game', gameRouter(game));
  app.get('/api/info', (_req, res) => {
    res.json({ hasGame: game.state !== null, lanHosts: game.runtime().lanHosts });
  });
  app.use('/uploads', express.static(paths.uploads, { fallthrough: false, maxAge: '1h' }));

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: { key: 'errors.notFound' } });
  });

  // Production: serve the built client (single port). In dev, Vite serves it.
  if (!IS_DEV && existsSync(CLIENT_DIST)) {
    app.use(express.static(CLIENT_DIST, { index: false, maxAge: '1h' }));
    app.use((req, res, next) => {
      if (req.method !== 'GET' || !req.accepts('html')) return next();
      res.sendFile(join(CLIENT_DIST, 'index.html'));
    });
  }

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof HttpError) {
      res.status(err.status).json({ error: { key: err.key, params: err.params } });
    } else if (err instanceof ZodError) {
      res.status(400).json({ error: { key: 'errors.validation' }, fields: toFieldErrors(err) });
    } else {
      console.error(err);
      res.status(500).json({ error: { key: 'errors.server' } });
    }
  });

  return app;
}

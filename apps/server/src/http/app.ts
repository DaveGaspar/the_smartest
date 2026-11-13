import { existsSync } from 'node:fs';
import { join } from 'node:path';
import express, { type NextFunction, type Request, type Response } from 'express';
import multer from 'multer';
import { ZodError } from 'zod';
import { toFieldErrors } from '@smartest/shared';
import { CLIENT_DIST, IS_DEV, paths } from '../env';
import type { Services } from '../services';
import { authRouter } from './auth';
import { contentRouter } from './content';
import { HttpError } from './errors';
import { gameRouter } from './game';
import { importExportRouter } from './importExport';
import { settingsRouter } from './settings';

export function createApp(svc: Services) {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 'loopback');
  app.use(express.json({ limit: '5mb' }));

  app.use('/api/admin', authRouter());
  app.use('/api/game', gameRouter(svc));
  app.use('/api/settings', settingsRouter(svc));
  app.use('/api/io', importExportRouter(svc));
  app.use('/api', contentRouter(svc));
  app.get('/api/info', (_req, res) => {
    res.json({ hasGame: svc.game.state !== null, lanHosts: svc.game.runtime().lanHosts });
  });

  // Uploaded media: never executable (SVG scripts etc.).
  app.use(
    '/uploads',
    (_req, res, next) => {
      res.setHeader('Content-Security-Policy', "default-src 'none'; img-src 'self'; media-src 'self'; style-src 'unsafe-inline'; sandbox");
      res.setHeader('X-Content-Type-Options', 'nosniff');
      next();
    },
    express.static(paths.uploads, { fallthrough: false, maxAge: '1h' }),
  );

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
    } else if (err instanceof multer.MulterError) {
      res.status(413).json({ error: { key: err.code === 'LIMIT_FILE_SIZE' ? 'errors.fileTooLarge' : 'errors.invalid' } });
    } else if (err && typeof err === 'object' && 'status' in err && (err as { status: number }).status === 404) {
      res.status(404).json({ error: { key: 'errors.notFound' } });
    } else {
      console.error(err);
      res.status(500).json({ error: { key: 'errors.server' } });
    }
  });

  return app;
}

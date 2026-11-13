import { Router } from 'express';
import multer from 'multer';
import { exportBackup, importBackup } from '../import/backup';
import { importQuestions } from '../import/questions';
import { parseSheet, templateCsv, templateXlsx } from '../import/sheet';
import type { Services } from '../services';
import { HttpError, requireAdmin } from './errors';

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 500 * 1024 * 1024, files: 2 } });

export function importExportRouter(svc: Services): Router {
  const r = Router();
  r.use(requireAdmin);

  r.get('/backup', (_req, res) => {
    const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', `attachment; filename="smartest-backup-${stamp}.zip"`);
    res.send(exportBackup(svc.repo));
  });

  r.post('/backup', upload.single('file'), (req, res) => {
    if (!req.file) throw new HttpError(400, 'errors.noFile');
    const phase = svc.game.state?.phase;
    if (phase && phase !== 'WINNER' && phase !== 'ABORTED') throw new HttpError(409, 'errors.gameInProgress');
    res.json(importBackup(svc.repo, req.file.buffer));
  });

  r.get('/template.csv', (_req, res) => {
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="questions-template.csv"');
    res.send(templateCsv());
  });

  r.get('/template.xlsx', async (_req, res) => {
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename="questions-template.xlsx"');
    res.send(await templateXlsx());
  });

  /** Import questions from CSV/XLSX (+ optional media zip). `?commit=1` writes; otherwise a dry run. */
  r.post(
    '/questions',
    upload.fields([
      { name: 'sheet', maxCount: 1 },
      { name: 'media', maxCount: 1 },
    ]),
    async (req, res) => {
      const files = req.files as Record<string, Express.Multer.File[]> | undefined;
      const sheet = files?.sheet?.[0];
      if (!sheet) throw new HttpError(400, 'errors.noFile');
      let rows;
      try {
        rows = await parseSheet(sheet.buffer, sheet.originalname);
      } catch {
        throw new HttpError(400, 'errors.badSheet');
      }
      const commit = req.query.commit === '1';
      res.json(importQuestions(svc.repo, rows, files?.media?.[0]?.buffer, commit));
    },
  );

  return r;
}

import {
  decipherWordInputSchema,
  questionInputSchema,
  topicInputSchema,
} from '@smartest/shared';
import { Router } from 'express';
import multer from 'multer';
import { z } from 'zod';
import type { Services } from '../services';
import { storeMedia } from '../media';
import { HttpError, requireAdmin } from './errors';

const idsSchema = z.object({ ids: z.array(z.string()).min(1) });

export function contentRouter(svc: Services): Router {
  const { repo } = svc;
  const r = Router();
  r.use(requireAdmin);

  // --- topics ----------------------------------------------------------------------
  r.get('/topics', (_req, res) => {
    const counts = new Map<string, number>();
    for (const q of repo.listQuestions()) if (q.topicId) counts.set(q.topicId, (counts.get(q.topicId) ?? 0) + 1);
    res.json(repo.listTopics().map((t) => ({ ...t, questionCount: counts.get(t.id) ?? 0 })));
  });
  r.post('/topics', (req, res) => {
    res.status(201).json(repo.createTopic(topicInputSchema.parse(req.body)));
  });
  r.put('/topics/:id', (req, res) => {
    const t = repo.updateTopic(req.params.id, topicInputSchema.parse(req.body));
    if (!t) throw new HttpError(404, 'errors.notFound');
    res.json(t);
  });
  r.delete('/topics/:id', (req, res) => {
    repo.deleteTopic(req.params.id);
    res.json({ ok: true });
  });

  // --- questions -------------------------------------------------------------------
  r.get('/questions', (_req, res) => {
    res.json(repo.listQuestions());
  });
  r.get('/questions/:id', (req, res) => {
    const q = repo.getQuestion(req.params.id);
    if (!q) throw new HttpError(404, 'errors.notFound');
    res.json(q);
  });
  r.post('/questions', (req, res) => {
    res.status(201).json(repo.createQuestion(questionInputSchema.parse(req.body)));
  });
  r.put('/questions/:id', (req, res) => {
    const q = repo.updateQuestion(req.params.id, questionInputSchema.parse(req.body));
    if (!q) throw new HttpError(404, 'errors.notFound');
    svc.cleanupMedia();
    res.json(q);
  });
  r.post('/questions/:id/duplicate', (req, res) => {
    const q = repo.getQuestion(req.params.id);
    if (!q) throw new HttpError(404, 'errors.notFound');
    const input = questionInputSchema.parse({ ...q });
    res.status(201).json(repo.createQuestion(input));
  });
  r.post('/questions/delete', (req, res) => {
    const { ids } = idsSchema.parse(req.body);
    const deleted = repo.deleteQuestions(ids);
    svc.cleanupMedia();
    res.json({ deleted });
  });
  r.post('/questions/reset-usage', (_req, res) => {
    repo.resetUsage();
    res.json({ ok: true });
  });
  r.post('/demo/delete', (_req, res) => {
    const result = repo.deleteDemo();
    svc.cleanupMedia();
    res.json(result);
  });

  // --- decipher words -----------------------------------------------------------------
  r.get('/words', (_req, res) => {
    res.json(repo.listWords());
  });
  r.post('/words', (req, res) => {
    res.status(201).json(repo.createWord(decipherWordInputSchema.parse(req.body)));
  });
  r.put('/words/:id', (req, res) => {
    const w = repo.updateWord(req.params.id, decipherWordInputSchema.parse(req.body));
    if (!w) throw new HttpError(404, 'errors.notFound');
    res.json(w);
  });
  r.delete('/words/:id', (req, res) => {
    repo.deleteWord(req.params.id);
    res.json({ ok: true });
  });

  // --- media uploads --------------------------------------------------------------------
  const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 20 * 1024 * 1024, files: 1 } });
  r.post('/uploads', upload.single('file'), (req, res) => {
    const file = req.file;
    if (!file) throw new HttpError(400, 'errors.noFile');
    const kind = req.query.kind === 'image' || req.query.kind === 'audio' ? req.query.kind : undefined;
    res.status(201).json(storeMedia(file.buffer, file.mimetype, kind));
  });

  return r;
}

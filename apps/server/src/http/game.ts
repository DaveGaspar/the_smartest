import { gameSetupSchema, langSchema } from '@smartest/shared';
import { desc, ne } from 'drizzle-orm';
import { Router } from 'express';
import { z } from 'zod';
import { games } from '../db/schema';
import { autoSetup, buildGrid, drawR1, pickWord, prepareGame, r2TopicStats } from '../game/prepare';
import type { Services } from '../services';
import { HttpError, requireAdmin } from './errors';

const gridSchema = z.object({
  rows: z.array(z.string()),
  size: z.number().int().min(3).max(8),
  layout: z.array(z.object({ points: z.number().int().min(1).max(3), questionId: z.string().nullable() })).optional(),
  exclude: z.array(z.string()).default([]),
});

export function gameRouter(svc: Services): Router {
  const { game, repo } = svc;
  const r = Router();
  r.use(requireAdmin);

  // --- new-game wizard helpers ------------------------------------------------------------
  r.get('/setup/r1', (req, res) => {
    const count = Math.min(200, Math.max(1, Number(req.query.count) || repo.getGameSettings().r1QuestionCount));
    const exclude = typeof req.query.exclude === 'string' && req.query.exclude ? req.query.exclude.split(',') : [];
    res.json(drawR1(repo, count, exclude));
  });

  r.get('/setup/r2-topics', (_req, res) => {
    res.json(r2TopicStats(repo));
  });

  r.post('/setup/grid', (req, res) => {
    const { rows, size, layout, exclude } = gridSchema.parse(req.body);
    const typed = layout?.map((c) => ({ points: c.points as 1 | 2 | 3, questionId: c.questionId }));
    res.json(buildGrid(repo, rows, size, typed, exclude));
  });

  r.get('/setup/word', (_req, res) => {
    res.json({ id: pickWord(repo) });
  });

  /** Create a game from the wizard and open the lobby. */
  r.post('/', (req, res) => {
    if (game.inProgress()) throw new HttpError(409, 'errors.gameInProgress');
    const setup = gameSetupSchema.parse(req.body.setup);
    const language = langSchema.catch('hy').parse(req.body.language);
    repo.setSetting('game', setup.settings);
    const state = game.startGame(prepareGame(repo, setup, language));
    res.json({ id: state.id });
  });

  /** A full setup built from the saved settings (wizard starting point). */
  r.get('/setup/auto', (_req, res) => {
    res.json(autoSetup(repo, repo.getGameSettings()));
  });

  /** Create a game straight from defaults and open the lobby. */
  r.post('/quick', (req, res) => {
    if (game.inProgress()) throw new HttpError(409, 'errors.gameInProgress');
    const language = langSchema.catch('hy').parse(req.body?.language);
    const setup = autoSetup(repo, repo.getGameSettings());
    if (setup.r1QuestionIds.length === 0) throw new HttpError(400, 'errors.r1QuestionsRequired');
    const state = game.startGame(prepareGame(repo, setup, language));
    res.json({ id: state.id });
  });

  /** Close an ended game (back to the title card). */
  r.post('/close', (_req, res) => {
    game.closeGame();
    res.json({ ok: true });
  });

  // --- history ---------------------------------------------------------------------------
  r.get('/history', (_req, res) => {
    res.json(
      repo.db
        .select({
          id: games.id,
          status: games.status,
          title: games.title,
          createdAt: games.createdAt,
          endedAt: games.endedAt,
          standings: games.standings,
        })
        .from(games)
        .where(ne(games.status, 'active'))
        .orderBy(desc(games.createdAt))
        .all(),
    );
  });

  return r;
}

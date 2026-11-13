import { DEFAULT_SETTINGS } from '@smartest/shared';
import { Router } from 'express';
import type { Orchestrator } from '../game/orchestrator';
import { HttpError, requireAdmin } from './errors';

export function gameRouter(game: Orchestrator): Router {
  const r = Router();
  r.use(requireAdmin);

  /** Open an empty lobby with default settings (until the new-game wizard exists). */
  r.post('/lobby', (_req, res) => {
    if (game.state && !['WINNER', 'ABORTED', 'LOBBY'].includes(game.state.phase)) {
      throw new HttpError(409, 'errors.gameInProgress');
    }
    const state = game.startGame({
      settings: { ...DEFAULT_SETTINGS },
      language: 'hy',
      content: { questions: {}, topics: {} },
      r1QuestionIds: [],
      tiebreakPool: [],
      decipherWord: null,
      r2Circles: [],
      r2Pools: {},
      r3: { rows: [], cells: [], spares: {} },
    });
    res.json({ id: state.id });
  });

  return r;
}

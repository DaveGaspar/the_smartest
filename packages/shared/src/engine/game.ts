// The game reducer: (state, action, ctx) → (new state, effects). Pure: no I/O, no clocks,
// no randomness except through `ctx`.

import type { AdminAction, PlayerIntent } from '../schemas';
import type {
  GameContent,
  GameSettings,
  GameState,
  Lang,
  Points,
} from '../types';
import { type Ctx, type Effects, fail, newEffects } from './core';
import { joinPlayer, kickPlayer, renamePlayer } from './lobby';

export type EngineAction =
  | { type: 'admin'; action: AdminAction }
  | { type: 'player'; playerId: string; intent: PlayerIntent }
  | { type: 'join'; playerId: string; name: string; avatar: string }
  | { type: 'timerExpired'; timerId: number }
  | { type: 'audioEnded'; seq: number }
  /** Server restarted: pause running timers. */
  | { type: 'restore' };

export interface ReduceResult {
  state: GameState;
  effects: Effects;
}

/** Everything the server prepares (from the database) before a game starts. */
export interface PreparedGame {
  id: string;
  settings: GameSettings;
  language: Lang;
  content: GameContent;
  r1QuestionIds: string[];
  tiebreakPool: string[];
  decipherWord: { id: string; word_hy: string; word_en: string; hint_hy: string | null; hint_en: string | null } | null;
  r2Circles: string[][];
  r2Pools: Record<string, string[]>;
  r3: {
    rows: string[];
    cells: { points: Points; questionId: string | null }[];
    spares: Record<string, string[]>;
  };
}

export function createGame(prep: PreparedGame, now: number): GameState {
  return {
    id: prep.id,
    version: 1,
    createdAt: now,
    endedAt: null,
    settings: prep.settings,
    phase: 'LOBBY',
    players: [],
    content: prep.content,
    contentRev: 1,
    tiebreakPool: prep.tiebreakPool,
    r1: { questionIds: prep.r1QuestionIds, index: -1, openedAt: null, closed: false, answers: {}, revealed: [], skipped: [] },
    decipher: {
      wordId: prep.decipherWord?.id ?? null,
      word_hy: prep.decipherWord?.word_hy ?? '',
      word_en: prep.decipherWord?.word_en ?? '',
      hint_hy: prep.decipherWord?.hint_hy ?? null,
      hint_en: prep.decipherWord?.hint_en ?? null,
      lang: null,
      startedAt: null,
      closed: false,
      skipped: false,
      solves: [],
      attempts: {},
      order: null,
    },
    r2: { circles: prep.r2Circles, pools: prep.r2Pools, order: [], circle: 0, slot: 0, picks: [], marks: [], turn: null },
    r3: {
      finalists: [],
      size: prep.settings.r3GridSize,
      rows: prep.r3.rows,
      cells: prep.r3.cells.map((c) => ({ points: c.points, questionId: c.questionId, owner: null })),
      spares: prep.r3.spares,
      turn: 0,
      active: null,
      history: [],
      bonus: null,
      decided: false,
    },
    results: null,
    tiebreak: null,
    adjustments: { r1: {}, r2: {}, r3: {} },
    timer: null,
    display: { language: prep.language, showQr: false, holding: false, leaderboard: false, advertisedHost: null },
    audio: { questionId: null, playing: false, seq: 0, restartSeq: 0 },
    volume: { master: 0.9, music: 0.5, sfx: 0.8, muted: false },
    standings: null,
  };
}

const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

export function reduce(prev: GameState, action: EngineAction, ctx: Ctx): ReduceResult {
  const state = clone(prev);
  const fx = newEffects();

  switch (action.type) {
    case 'join':
      joinPlayer(state, fx, action.playerId, action.name, action.avatar, ctx.now);
      break;
    case 'admin':
      reduceAdmin(state, fx, action.action, ctx);
      break;
    case 'player':
      fail('errors.notAvailable');
      break;
    case 'timerExpired':
    case 'audioEnded':
    case 'restore':
      break;
  }

  state.version = prev.version + 1;
  return { state, effects: fx };
}

function reduceAdmin(state: GameState, fx: Effects, action: AdminAction, _ctx: Ctx): void {
  switch (action.type) {
    case 'kick':
      kickPlayer(state, fx, action.playerId);
      return;
    case 'rename':
      renamePlayer(state, fx, action.playerId, action.name);
      return;
    case 'display':
      Object.assign(state.display, action.patch);
      return;
    case 'volume':
      Object.assign(state.volume, action.patch);
      return;
    default:
      fail('errors.notAvailable');
  }
}

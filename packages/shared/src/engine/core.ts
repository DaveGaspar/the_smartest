// Engine plumbing shared by every round: errors, context, effects, small helpers.

import type { Cue, GameState, I18nMessage, Player } from '../types';

/** A rule violation. `key` is an i18n key under `errors.`. */
export class GameError extends Error {
  constructor(
    public readonly key: string,
    public readonly params?: Record<string, string | number>,
  ) {
    super(key);
    this.name = 'GameError';
  }
  toMessage(): I18nMessage {
    return this.params ? { key: this.key, params: this.params } : { key: this.key };
  }
}

export interface Ctx {
  now: number;
  /** Uniform [0, 1). Injected so tests are deterministic. */
  random: () => number;
}

/** Side effects collected while reducing; the server acts on them. */
export interface Effects {
  cues: Cue[];
  /** Questions shown for the first time (bump `timesUsed`). */
  used: string[];
  /** Messages for the admin (toasts). */
  notices: I18nMessage[];
  /** Arbitrary reply for the caller (e.g. decipher guess result). */
  reply?: unknown;
  /** Event-log entries for overrides and other notable actions. */
  log: { type: string; payload: unknown }[];
  /** Answer-key fixes to write back to the question bank. */
  regrades: { questionId: string; correctIndex: number }[];
  /** Decipher words used (bump `timesUsed`). */
  wordsUsed: string[];
  /** The game just ended (WINNER or ABORTED). */
  finished: boolean;
}

export function newEffects(): Effects {
  return { cues: [], used: [], notices: [], log: [], regrades: [], wordsUsed: [], finished: false };
}

export function fail(key: string, params?: Record<string, string | number>): never {
  throw new GameError(key, params);
}

export function getPlayer(state: GameState, playerId: string): Player {
  const p = state.players.find((x) => x.id === playerId);
  if (!p) fail('errors.playerNotFound');
  return p;
}

export function activePlayers(state: GameState): Player[] {
  return state.players.filter((p) => p.status === 'active');
}

export function isActive(state: GameState, playerId: string): boolean {
  return state.players.some((p) => p.id === playerId && p.status === 'active');
}

/** Fisher–Yates shuffle using the injected RNG. Returns a new array. */
export function shuffle<T>(items: readonly T[], random: () => number): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

/** Small deterministic PRNG (mulberry32) for tests and seeded draws. */
export function seededRandom(seed: number): () => number {
  let t = seed >>> 0;
  return () => {
    t = (t + 0x6d2b79f5) >>> 0;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

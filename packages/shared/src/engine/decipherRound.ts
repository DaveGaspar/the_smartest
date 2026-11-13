// Decipherer: players decode a keypad code; solve time sets the order for rounds 2 and 3.

import type { GameState, Lang } from '../types';
import { type Ctx, type Effects, activePlayers, fail, isActive } from './core';
import { encodeWord, guessMatches, validateWord } from './decipher';
import { clearTimer, startTimer } from './timer';

export function decipherWord(state: GameState, lang: Lang): string {
  return lang === 'hy' ? state.decipher.word_hy : state.decipher.word_en;
}

export function decipherStart(state: GameState, fx: Effects, ctx: Ctx): void {
  const d = state.decipher;
  // The puzzle uses the dashboard's current language, locked now.
  const lang = state.display.language;
  if (!validateWord(decipherWord(state, lang), lang).ok) fail('errors.noDecipherWord');
  d.lang = lang;
  d.startedAt = ctx.now;
  d.closed = false;
  d.solves = [];
  d.attempts = {};
  state.phase = 'DECIPHER';
  startTimer(state, 'decipher', state.settings.decipherTimeLimitSec, ctx.now);
  if (d.wordId) fx.wordsUsed.push(d.wordId);
  fx.cues.push({ name: 'questionAppear' });
}

export function decipherCode(state: GameState): number[] | null {
  const d = state.decipher;
  if (!d.lang) return null;
  return encodeWord(decipherWord(state, d.lang), d.lang);
}

export function decipherGuess(state: GameState, fx: Effects, playerId: string, guess: string, ctx: Ctx): boolean {
  const d = state.decipher;
  if (state.phase !== 'DECIPHER' || d.closed || !d.lang) fail('errors.answerClosed');
  if (!isActive(state, playerId)) fail('errors.notPlaying');
  if (d.solves.some((s) => s.playerId === playerId)) fail('errors.alreadySolved');
  d.attempts[playerId] = (d.attempts[playerId] ?? 0) + 1;
  const correct = guessMatches(guess, decipherWord(state, d.lang), d.lang);
  if (correct) {
    d.solves.push({ playerId, ms: ctx.now - (d.startedAt ?? ctx.now) });
    fx.cues.push({ name: 'solve', playerId });
    if (activePlayers(state).every((p) => d.solves.some((s) => s.playerId === p.id))) {
      d.closed = true;
      clearTimer(state);
    }
  }
  return correct;
}

/** Solvers by time, then everyone else by their R1 ranking. */
export function decipherOrder(state: GameState): string[] {
  const active = activePlayers(state).map((p) => p.id);
  const solved = [...state.decipher.solves].sort((a, b) => a.ms - b.ms).map((s) => s.playerId);
  const r1 = state.rankings.r1 ?? [];
  const rest = [...r1.filter((id) => active.includes(id)), ...active.filter((id) => !r1.includes(id))].filter(
    (id) => !solved.includes(id),
  );
  return [...solved.filter((id) => active.includes(id)), ...rest];
}

export function decipherFinish(state: GameState, fx: Effects): void {
  const d = state.decipher;
  d.closed = true;
  clearTimer(state);
  d.order = decipherOrder(state);
  state.phase = 'DECIPHER_RESULTS';
  fx.cues.push({ name: 'reveal' });
}

/** Skip the decipher: the R1 ranking sets the order. */
export function decipherSkip(state: GameState, fx: Effects): void {
  if (!['DECIPHER_INTRO', 'DECIPHER'].includes(state.phase)) fail('errors.notAvailable');
  state.decipher.skipped = true;
  state.decipher.solves = [];
  decipherFinish(state, fx);
  fx.log.push({ type: 'decipherSkipped', payload: {} });
}

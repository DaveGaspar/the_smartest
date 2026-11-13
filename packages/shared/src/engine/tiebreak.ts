// TIEBREAK: sudden-death multiple choice (§5.5). Pure resolver plus the game-phase glue.

import { TIEBREAK_FASTEST_AFTER } from '../constants';
import type { GameState, RoundResults, TieResolver } from '../types';
import { type Ctx, type Effects, fail } from './core';
import { clearTimer, startTimer } from './timer';

/** Start resolving a tie: `slotsNeeded` of `tiedPlayers` must advance. */
export function resolveTie(tiedPlayers: string[], slotsNeeded: number): TieResolver {
  const t: TieResolver = { contenders: [...tiedPlayers], slots: Math.max(0, slotsNeeded), winners: [], asked: 0, done: false };
  return settle(t);
}

/** If the remaining contenders exactly fill (or can't exceed) the remaining slots, they all advance. */
function settle(t: TieResolver): TieResolver {
  if (t.slots <= 0) return { ...t, slots: 0, done: true };
  if (t.contenders.length <= t.slots) {
    return { ...t, winners: [...t.winners, ...t.contenders], slots: t.slots - t.contenders.length, contenders: [], done: true };
  }
  return t;
}

/** True once five questions passed without a resolution: the next one goes to the fastest correct answer. */
export function isFastestMode(t: TieResolver): boolean {
  return t.asked >= TIEBREAK_FASTEST_AFTER;
}

/**
 * Apply one question. `correct` = contenders who answered correctly, fastest first.
 * Returns the new resolver and who advanced on this question.
 */
export function tieStep(t: TieResolver, correct: string[]): { next: TieResolver; advanced: string[] } {
  if (t.done) return { next: t, advanced: [] };
  const C = correct.filter((id, i) => t.contenders.includes(id) && correct.indexOf(id) === i);
  const fastest = isFastestMode(t);
  const base = { ...t, asked: t.asked + 1 };

  // |C| == 0: nobody changes, ask another question.
  if (C.length === 0) return { next: base, advanced: [] };

  const advance = (ids: string[]) => {
    const next = settle({
      ...base,
      winners: [...t.winners, ...ids],
      slots: t.slots - ids.length,
      contenders: t.contenders.filter((id) => !ids.includes(id)),
    });
    return { next, advanced: ids };
  };

  if (fastest) return advance(C.slice(0, t.slots));
  if (C.length === t.slots) return advance(C);
  // |C| > slots: only the correct ones stay in contention.
  if (C.length > t.slots) return { next: settle({ ...base, contenders: C }), advanced: [] };
  // 0 < |C| < slots: they advance, the rest continue for the remaining slots.
  return advance(C);
}

// ---------------------------------------------------------------------------
// Game glue
// ---------------------------------------------------------------------------

const RESULTS_PHASE = { r1: 'R1_RESULTS', r2: 'R2_RESULTS', r3: 'R3_RESULTS' } as const;

export function resultsPhaseFor(results: RoundResults) {
  return RESULTS_PHASE[results.round];
}

export function startTiebreak(state: GameState): void {
  const res = state.results;
  if (!res || res.tied.length === 0) fail('errors.noTie');
  const resolver = resolveTie(res.tied, res.tieSlots);
  state.tiebreak = {
    ...resolver,
    round: res.round,
    questionId: null,
    openedAt: null,
    closed: false,
    answers: {},
    lastCorrect: [],
    lastAdvanced: [],
  };
  state.phase = 'TIEBREAK_INTRO';
}

export function tiebreakAsk(state: GameState, fx: Effects, ctx: Ctx): void {
  const tb = state.tiebreak;
  if (!tb) fail('errors.notAvailable');
  const qid = state.tiebreakPool.shift();
  if (!qid) fail('errors.noTiebreakQuestions');
  tb.questionId = qid;
  tb.openedAt = ctx.now;
  tb.closed = false;
  tb.answers = {};
  tb.lastCorrect = [];
  tb.lastAdvanced = [];
  state.phase = 'TIEBREAK_QUESTION';
  startTimer(state, 'tiebreak', state.settings.tiebreakTimerSec, ctx.now);
  fx.used.push(qid);
  fx.cues.push({ name: 'questionAppear' });
}

export function tiebreakAnswer(state: GameState, playerId: string, questionId: string, choice: number, ctx: Ctx): void {
  const tb = state.tiebreak;
  if (state.phase !== 'TIEBREAK_QUESTION' || !tb || tb.closed) fail('errors.answerClosed');
  if (tb.questionId !== questionId) fail('errors.answerClosed');
  if (!tb.contenders.includes(playerId)) fail('errors.notInTiebreak');
  if (tb.answers[playerId]) fail('errors.alreadyAnswered');
  tb.answers[playerId] = { choice, ms: ctx.now - (tb.openedAt ?? ctx.now) };
  if (state.settings.r1AutoCloseWhenAllAnswered && tb.contenders.every((id) => tb.answers[id])) {
    tb.closed = true;
    clearTimer(state);
  }
}

export function tiebreakReveal(state: GameState, fx: Effects): void {
  const tb = state.tiebreak;
  if (!tb || !tb.questionId) fail('errors.notAvailable');
  const q = state.content.questions[tb.questionId];
  tb.closed = true;
  clearTimer(state);
  const correct = Object.entries(tb.answers)
    .filter(([id, a]) => tb.contenders.includes(id) && a.choice === q?.correctIndex)
    .sort((a, b) => a[1].ms - b[1].ms)
    .map(([id]) => id);
  const { next, advanced } = tieStep(tb, correct);
  Object.assign(tb, next);
  tb.lastCorrect = correct;
  tb.lastAdvanced = advanced;
  state.phase = 'TIEBREAK_REVEAL';
  fx.cues.push({ name: 'reveal' });
}

/** Finish the tie-break and return to the round results with the winners filled in. */
export function finishTiebreak(state: GameState, winners: string[]): void {
  const res = state.results;
  if (!res) fail('errors.notAvailable');
  res.tieWinners = winners;
  state.tiebreak = null;
  clearTimer(state);
  state.phase = resultsPhaseFor(res);
}

/** Admin decides a tie by hand (e.g. no tie-break questions left). */
export function decideTie(state: GameState, fx: Effects, winners: string[]): void {
  const res = state.results;
  if (!res || res.tied.length === 0) fail('errors.noTie');
  const unique = [...new Set(winners)];
  if (unique.length !== res.tieSlots || unique.some((id) => !res.tied.includes(id))) {
    fail('errors.tieWinnersCount', { count: res.tieSlots });
  }
  fx.log.push({ type: 'tieDecided', payload: { round: res.round, winners: unique } });
  finishTiebreak(state, unique);
}

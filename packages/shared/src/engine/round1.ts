// Round 1: qualifier. Everyone answers multiple choice on their phones; +1 per correct answer.

import type { GameState } from '../types';
import { type Ctx, type Effects, activePlayers, fail, isActive } from './core';
import { buildResults, refreshResults } from './results';
import { clearTimer, startTimer } from './timer';
import { playQuestionAudio, stopAudio } from './audio';

export function r1CurrentId(state: GameState): string | null {
  return state.r1.questionIds[state.r1.index] ?? null;
}

/** Show question `index` and open the answer window. */
export function r1Open(state: GameState, fx: Effects, index: number, ctx: Ctx): void {
  const qid = state.r1.questionIds[index];
  if (!qid) fail('errors.noQuestions');
  const q = state.content.questions[qid];
  state.r1.index = index;
  state.r1.openedAt = ctx.now;
  state.r1.closed = false;
  state.r1.answers[qid] = {};
  state.phase = 'R1_QUESTION';
  const waitForAudio = !!(q?.audioPath && q.timerStartsAfterAudio);
  startTimer(state, 'r1', state.settings.r1TimerSec, ctx.now, waitForAudio);
  playQuestionAudio(state, q);
  fx.used.push(qid);
  fx.cues.push({ name: 'questionAppear' });
}

export function r1Answer(state: GameState, playerId: string, questionId: string, choice: number, ctx: Ctx): void {
  const r1 = state.r1;
  if (state.phase !== 'R1_QUESTION' || r1.closed) fail('errors.answerClosed');
  const qid = r1CurrentId(state);
  if (!qid || qid !== questionId) fail('errors.answerClosed');
  if (!isActive(state, playerId)) fail('errors.notPlaying');
  const answers = (r1.answers[qid] ??= {});
  // One tap locks the answer in.
  if (answers[playerId]) fail('errors.alreadyAnswered');
  answers[playerId] = { choice, ms: ctx.now - (r1.openedAt ?? ctx.now) };

  if (state.settings.r1AutoCloseWhenAllAnswered && activePlayers(state).every((p) => answers[p.id])) {
    r1.closed = true;
    clearTimer(state);
  }
}

/** Close the window (if open) and reveal: the question is scored from now on. */
export function r1Reveal(state: GameState, fx: Effects): void {
  const qid = r1CurrentId(state);
  if (!qid) fail('errors.notAvailable');
  state.r1.closed = true;
  clearTimer(state);
  stopAudio(state);
  if (!state.r1.revealed.includes(qid)) state.r1.revealed.push(qid);
  state.phase = 'R1_REVEAL';
  fx.cues.push({ name: 'reveal' });
}

/** Next question, or the results after the last one. */
export function r1Next(state: GameState, fx: Effects, ctx: Ctx): void {
  const next = state.r1.index + 1;
  if (next < state.r1.questionIds.length) r1Open(state, fx, next, ctx);
  else r1Finish(state, fx);
}

export function r1Finish(state: GameState, fx: Effects): void {
  clearTimer(state);
  stopAudio(state);
  state.r1.closed = true;
  state.results = buildResults(state, 'r1');
  state.phase = 'R1_RESULTS';
  fx.cues.push({ name: 'roundIntro' });
}

/** Skip the current question: it isn't scored. */
export function r1Skip(state: GameState, fx: Effects, ctx: Ctx): void {
  const qid = r1CurrentId(state);
  if (qid && !state.r1.revealed.includes(qid) && !state.r1.skipped.includes(qid)) state.r1.skipped.push(qid);
  r1Next(state, fx, ctx);
}

/** Fix the answer key of a revealed question; scores recompute automatically. */
export function r1Regrade(state: GameState, fx: Effects, questionId: string, correctIndex: number): void {
  if (!['R1_REVEAL', 'R1_RESULTS'].includes(state.phase)) fail('errors.notAvailable');
  if (!state.r1.revealed.includes(questionId)) fail('errors.notRevealed');
  const q = state.content.questions[questionId];
  if (!q || q.kind !== 'mc') fail('errors.notAvailable');
  if (state.results?.revealed && state.results.round === 'r1') fail('errors.alreadyRevealed');
  const from = q.correctIndex;
  q.correctIndex = correctIndex;
  state.contentRev += 1;
  fx.regrades.push({ questionId, correctIndex });
  fx.log.push({ type: 'regrade', payload: { questionId, from, to: correctIndex } });
  if (state.phase === 'R1_RESULTS') refreshResults(state);
}

/** Answer distribution for the reveal: count per option. */
export function r1Counts(state: GameState, questionId: string): number[] {
  const counts = [0, 0, 0, 0];
  for (const a of Object.values(state.r1.answers[questionId] ?? {})) counts[a.choice] = (counts[a.choice] ?? 0) + 1;
  return counts;
}

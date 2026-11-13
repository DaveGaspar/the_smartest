// Round 2: topic speed round. Players answer aloud; the admin marks ✓ / ✗ / pass.

import { R2_JUDGE_SEC } from '../constants';
import type { GameState, R2MarkResult, R2Turn } from '../types';
import { type Ctx, type Effects, fail, isActive } from './core';
import { buildResults, eligibleFor } from './results';
import { clearTimer, startTimer } from './timer';

export function r2ActivePlayer(state: GameState): string | null {
  return state.r2.turn?.playerId ?? state.r2.order[state.r2.slot] ?? null;
}

/** Topics still free in the current circle (all of them again if every one is taken). */
export function r2AvailableTopics(state: GameState): string[] {
  const r2 = state.r2;
  const topics = r2.circles[r2.circle] ?? [];
  const taken = new Set(r2.picks.filter((p) => p.circle === r2.circle).map((p) => p.topicId));
  const free = topics.filter((t) => !taken.has(t));
  return free.length ? free : topics;
}

export function r2Start(state: GameState): void {
  if (state.r2.circles.length === 0 || state.r2.circles.every((c) => c.length === 0)) fail('errors.noR2Topics');
  state.r2.order = eligibleFor(state, 'r2');
  state.r2.circle = 0;
  state.r2.slot = 0;
  state.r2.turn = null;
  state.phase = 'R2_TOPIC_PICK';
  skipInactiveSlots(state);
}

/** Move past players who are no longer playing. Returns false when the round is over. */
function skipInactiveSlots(state: GameState): boolean {
  const r2 = state.r2;
  while (r2.circle < r2.circles.length) {
    while (r2.slot < r2.order.length) {
      if (isActive(state, r2.order[r2.slot]!)) return true;
      r2.slot += 1;
    }
    r2.circle += 1;
    r2.slot = 0;
  }
  return false;
}

export function r2PickTopic(state: GameState, topicId: string, byPlayer: string | null): void {
  if (state.phase !== 'R2_TOPIC_PICK') fail('errors.notAvailable');
  const r2 = state.r2;
  const playerId = r2.order[r2.slot];
  if (!playerId) fail('errors.notAvailable');
  if (byPlayer && byPlayer !== playerId) fail('errors.notYourTurn');
  if (!r2AvailableTopics(state).includes(topicId)) fail('errors.topicTaken');
  r2.picks.push({ circle: r2.circle, playerId, topicId });
  r2.turn = { playerId, topicId, circle: r2.circle, stage: 'ready', questionId: null };
  state.phase = 'R2_TURN';
}

function drawQuestion(state: GameState, fx: Effects, turn: R2Turn): void {
  const pool = state.r2.pools[turn.topicId] ?? [];
  turn.questionId = pool.shift() ?? null;
  state.r2.pools[turn.topicId] = pool;
  if (turn.questionId) fx.used.push(turn.questionId);
}

export function r2StartTurn(state: GameState, fx: Effects, ctx: Ctx): void {
  const turn = state.r2.turn;
  if (state.phase !== 'R2_TURN' || !turn || turn.stage !== 'ready') fail('errors.notAvailable');
  turn.stage = 'running';
  drawQuestion(state, fx, turn);
  startTimer(state, 'r2', state.settings.r2TurnSec, ctx.now);
  fx.cues.push({ name: 'questionAppear' });
}

export function r2Mark(state: GameState, fx: Effects, result: R2MarkResult): void {
  const turn = state.r2.turn;
  if (state.phase !== 'R2_TURN' || !turn || turn.stage !== 'running') fail('errors.notAvailable');
  if (!turn.questionId) fail('errors.noQuestions');
  state.r2.marks.push({ playerId: turn.playerId, topicId: turn.topicId, circle: turn.circle, questionId: turn.questionId, result });
  if (result === 'correct') fx.cues.push({ name: 'correct' });
  if (result === 'wrong') fx.cues.push({ name: 'wrong' });
  drawQuestion(state, fx, turn);
}

/** Skip the current question without a mark (e.g. a bad question). */
export function r2SkipQuestion(state: GameState, fx: Effects): void {
  const turn = state.r2.turn;
  if (state.phase !== 'R2_TURN' || !turn || turn.stage !== 'running') fail('errors.notAvailable');
  drawQuestion(state, fx, turn);
}

/** Time's up: the admin has a few seconds to judge the answer in flight. */
export function r2TimeUp(state: GameState, fx: Effects, ctx: Ctx): void {
  const turn = state.r2.turn;
  if (!turn || turn.stage !== 'running') return;
  fx.cues.push({ name: 'timesUp' });
  if (turn.questionId) {
    turn.stage = 'judging';
    startTimer(state, 'r2judge', R2_JUDGE_SEC, ctx.now);
  } else {
    r2EndTurn(state);
  }
}

export function r2Judge(state: GameState, fx: Effects, correct: boolean): void {
  const turn = state.r2.turn;
  if (state.phase !== 'R2_TURN' || !turn || turn.stage !== 'judging' || !turn.questionId) fail('errors.notAvailable');
  state.r2.marks.push({
    playerId: turn.playerId,
    topicId: turn.topicId,
    circle: turn.circle,
    questionId: turn.questionId,
    result: correct ? 'correct' : 'wrong',
  });
  fx.cues.push({ name: correct ? 'correct' : 'wrong' });
  r2EndTurn(state);
}

/** End the turn now; an unjudged question in flight doesn't count. */
export function r2EndTurn(state: GameState): void {
  const turn = state.r2.turn;
  if (!turn) fail('errors.notAvailable');
  turn.stage = 'done';
  turn.questionId = null;
  clearTimer(state);
  state.phase = 'R2_TURN_END';
}

/** Undo the last mark of this turn and put its question back in front of the admin. */
export function r2Undo(state: GameState, fx: Effects): void {
  const turn = state.r2.turn;
  if (!turn || !['R2_TURN', 'R2_TURN_END'].includes(state.phase)) fail('errors.nothingToUndo');
  const marks = state.r2.marks;
  const last = marks[marks.length - 1];
  if (!last || last.playerId !== turn.playerId || last.circle !== turn.circle || last.topicId !== turn.topicId) {
    fail('errors.nothingToUndo');
  }
  marks.pop();
  if (turn.stage === 'done') {
    // Re-judge the undone answer without a timer.
    turn.stage = 'judging';
    clearTimer(state);
    state.phase = 'R2_TURN';
  } else if (turn.questionId) {
    (state.r2.pools[turn.topicId] ??= []).unshift(turn.questionId);
  }
  turn.questionId = last.questionId;
  fx.log.push({ type: 'undo', payload: { round: 'r2', mark: last } });
}

/** After a turn: next player, next circle, or the results. */
export function r2Advance(state: GameState, fx: Effects): void {
  const r2 = state.r2;
  r2.turn = null;
  r2.slot += 1;
  if (skipInactiveSlots(state)) state.phase = 'R2_TOPIC_PICK';
  else r2Finish(state, fx);
}

export function r2Finish(state: GameState, fx: Effects): void {
  clearTimer(state);
  state.r2.turn = null;
  state.results = buildResults(state, 'r2');
  state.phase = 'R2_RESULTS';
  fx.cues.push({ name: 'roundIntro' });
}

export function r2IsLastTurn(state: GameState): boolean {
  const r2 = state.r2;
  for (let c = r2.circle, s = r2.slot + 1; c < r2.circles.length; c++, s = 0) {
    for (; s < r2.order.length; s++) if (isActive(state, r2.order[s]!)) return false;
  }
  return true;
}

export function r2TurnScore(state: GameState, playerId: string, circle: number): number {
  return state.r2.marks.filter((m) => m.playerId === playerId && m.circle === circle && m.result === 'correct').length;
}

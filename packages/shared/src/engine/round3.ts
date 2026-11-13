// Round 3: the final grid. Capture cells by answering aloud; the first 5-in-a-line earns a bonus.

import { R3_MAX_CELL_POINTS, R3_SCOREBOARD_EVERY } from '../constants';
import type { GameState } from '../types';
import { type Ctx, type Effects, fail, isActive } from './core';
import { buildResults, eligibleFor } from './results';
import { computeScores, rankingScore } from './scores';
import { clearTimer, startTimer } from './timer';
import { playQuestionAudio, stopAudio } from './audio';

const DIRECTIONS: [number, number][] = [
  [0, 1], // horizontal
  [1, 0], // vertical
  [1, 1], // diagonal ↘
  [1, -1], // diagonal ↙
];

/**
 * Cells of a run of at least `length` same-owner cells through `idx`, or null.
 * `owners` is row-major, size × size.
 */
export function findLine(owners: (string | null)[], size: number, idx: number, length: number): number[] | null {
  const owner = owners[idx];
  if (!owner) return null;
  const r0 = Math.floor(idx / size);
  const c0 = idx % size;
  for (const [dr, dc] of DIRECTIONS) {
    const line = [idx];
    for (const sign of [1, -1]) {
      let r = r0 + dr * sign;
      let c = c0 + dc * sign;
      while (r >= 0 && r < size && c >= 0 && c < size && owners[r * size + c] === owner) {
        line.push(r * size + c);
        r += dr * sign;
        c += dc * sign;
      }
    }
    if (line.length >= length) return line.sort((a, b) => a - b);
  }
  return null;
}

/**
 * Nobody can catch the leader any more: every other player's best case
 * (score + remaining turns × 3 + unclaimed bonus) is below the leader's score.
 */
export function isWinnerDecided(players: { score: number; remainingTurns: number }[], bonusAvailable: number): boolean {
  if (players.length < 2) return false;
  const sorted = [...players].sort((a, b) => b.score - a.score);
  const leader = sorted[0]!;
  if (sorted[1]!.score === leader.score) return false;
  return sorted.slice(1).every((p) => p.score + p.remainingTurns * R3_MAX_CELL_POINTS + bonusAvailable < leader.score);
}

export function r3TotalTurns(state: GameState): number {
  return state.settings.r3TurnsPerPlayer * state.r3.finalists.length;
}

export function r3ActivePlayer(state: GameState): string | null {
  const f = state.r3.finalists;
  return f.length ? (f[state.r3.turn % f.length] ?? null) : null;
}

/** A cell can be picked: no owner and a question still attached. */
export function r3CellOpen(state: GameState, cell: number): boolean {
  const c = state.r3.cells[cell];
  return !!c && !c.owner && !!c.questionId;
}

function anyOpen(state: GameState): boolean {
  return state.r3.cells.some((_, i) => r3CellOpen(state, i));
}

export function r3TurnsTaken(state: GameState, playerId: string): number {
  const n = state.r3.finalists.length;
  const idx = state.r3.finalists.indexOf(playerId);
  if (n === 0 || idx < 0) return 0;
  return Math.floor(state.r3.turn / n) + (state.r3.turn % n > idx ? 1 : 0);
}

export function r3Finished(state: GameState): boolean {
  return state.r3.turn >= r3TotalTurns(state) || !anyOpen(state);
}

export function r3Start(state: GameState): void {
  if (state.r3.cells.length === 0) fail('errors.noGrid');
  // Finalists in decipher order; that order also sets their colours.
  state.r3.finalists = eligibleFor(state, 'r2').filter((id) => isActive(state, id));
  if (state.r3.finalists.length === 0) fail('errors.notEnoughPlayers');
  state.r3.turn = 0;
  state.r3.active = null;
  state.phase = 'R3_PICK';
  skipInactiveTurns(state);
}

/** Skip turns of finalists who were removed. */
function skipInactiveTurns(state: GameState): void {
  const total = r3TotalTurns(state);
  while (state.r3.turn < total) {
    const p = r3ActivePlayer(state);
    if (p && isActive(state, p)) return;
    state.r3.turn += 1;
  }
}

export function r3PickCell(state: GameState, fx: Effects, cell: number, byPlayer: string | null, ctx: Ctx): void {
  if (state.phase !== 'R3_PICK') fail('errors.notAvailable');
  const player = r3ActivePlayer(state);
  if (byPlayer && byPlayer !== player) fail('errors.notYourTurn');
  if (!r3CellOpen(state, cell)) fail('errors.cellTaken');
  openCellQuestion(state, fx, cell, ctx);
}

function openCellQuestion(state: GameState, fx: Effects, cell: number, ctx: Ctx): void {
  const qid = state.r3.cells[cell]!.questionId!;
  const q = state.content.questions[qid];
  state.r3.active = cell;
  state.phase = 'R3_QUESTION';
  if (state.settings.r3QuestionTimerSec > 0) {
    startTimer(state, 'r3', state.settings.r3QuestionTimerSec, ctx.now, !!(q?.audioPath && q.timerStartsAfterAudio));
  } else {
    clearTimer(state);
  }
  playQuestionAudio(state, q);
  fx.used.push(qid);
  fx.cues.push({ name: 'questionAppear' });
}

function spareKey(topicId: string, points: number): string {
  return `${topicId}:${points}`;
}

/** Replace a cell's question with a spare of the same topic and points (null if none left). */
function replaceWithSpare(state: GameState, fx: Effects, cell: number): string | null {
  const topicId = state.r3.rows[Math.floor(cell / state.r3.size)];
  const c = state.r3.cells[cell]!;
  const pool = topicId ? state.r3.spares[spareKey(topicId, c.points)] : undefined;
  const spare = pool?.shift() ?? null;
  c.questionId = spare;
  if (!spare) fx.notices.push({ key: 'admin.notice.sparesOut' });
  return spare;
}

export function r3Mark(state: GameState, fx: Effects, correct: boolean): void {
  if (state.phase !== 'R3_QUESTION' || state.r3.active === null) fail('errors.notAvailable');
  const r3 = state.r3;
  const cell = r3.active!;
  const c = r3.cells[cell]!;
  const playerId = r3ActivePlayer(state)!;
  const questionId = c.questionId!;
  let bonus = false;
  let replacedWith: string | null = null;

  if (correct) {
    c.owner = playerId;
    fx.cues.push({ name: 'capture', playerId });
    if (!r3.bonus) {
      const line = findLine(
        r3.cells.map((x) => x.owner),
        r3.size,
        cell,
        state.settings.r3LineLength,
      );
      if (line) {
        r3.bonus = { playerId, cells: line };
        bonus = true;
        fx.cues.push({ name: 'lineBonus', playerId });
      }
    }
  } else {
    fx.cues.push({ name: 'wrong' });
    replacedWith = replaceWithSpare(state, fx, cell);
  }

  r3.history.push({ turn: r3.turn, playerId, cell, questionId, correct, bonus, replacedWith });
  r3.turn += 1;
  clearTimer(state);
  stopAudio(state);
  state.phase = 'R3_RESULT';
  r3.decided = winnerDecidedNow(state);
}

/** Skip the open question (bad question): swap in a spare, same turn. */
export function r3SkipQuestion(state: GameState, fx: Effects, ctx: Ctx): void {
  if (state.phase !== 'R3_QUESTION' || state.r3.active === null) fail('errors.notAvailable');
  const cell = state.r3.active;
  if (!replaceWithSpare(state, fx, cell)) {
    state.r3.active = null;
    clearTimer(state);
    stopAudio(state);
    state.phase = 'R3_PICK';
    return;
  }
  openCellQuestion(state, fx, cell, ctx);
}

export function r3Undo(state: GameState, fx: Effects): void {
  if (!['R3_RESULT', 'R3_PICK', 'R3_SCOREBOARD'].includes(state.phase)) fail('errors.nothingToUndo');
  const r3 = state.r3;
  const last = r3.history.pop();
  if (!last) fail('errors.nothingToUndo');
  const c = r3.cells[last.cell]!;
  if (last.correct) {
    c.owner = null;
    if (last.bonus) r3.bonus = null;
  } else {
    if (last.replacedWith) {
      const topicId = r3.rows[Math.floor(last.cell / r3.size)]!;
      (r3.spares[spareKey(topicId, c.points)] ??= []).unshift(last.replacedWith);
    }
    c.questionId = last.questionId;
  }
  r3.turn = last.turn;
  r3.active = last.cell;
  r3.decided = false;
  clearTimer(state);
  state.phase = 'R3_QUESTION';
  fx.log.push({ type: 'undo', payload: { round: 'r3', entry: last } });
}

/** After a result: scoreboard interlude, next pick, or the results. */
export function r3Advance(state: GameState, fx: Effects): void {
  const r3 = state.r3;
  r3.active = null;
  const n = r3.finalists.length;
  if (state.phase === 'R3_RESULT' && n > 0 && r3.turn % (n * R3_SCOREBOARD_EVERY) === 0 && r3.turn > 0) {
    state.phase = 'R3_SCOREBOARD';
    return;
  }
  skipInactiveTurns(state);
  if (r3Finished(state)) r3Finish(state, fx);
  else state.phase = 'R3_PICK';
}

export function r3Finish(state: GameState, fx: Effects): void {
  clearTimer(state);
  stopAudio(state);
  state.r3.active = null;
  state.results = buildResults(state, 'r3');
  state.phase = 'R3_RESULTS';
  fx.cues.push({ name: 'roundIntro' });
}

export function winnerDecidedNow(state: GameState): boolean {
  const scores = computeScores(state);
  const carry = state.settings.carryScoresBetweenRounds;
  const finalists = state.r3.finalists.filter((id) => isActive(state, id));
  const players = finalists.map((id) => ({
    score: rankingScore(scores[id] ?? { r1: 0, r2: 0, r3: 0 }, 'r3', carry),
    remainingTurns: Math.max(0, state.settings.r3TurnsPerPlayer - r3TurnsTaken(state, id)),
  }));
  return isWinnerDecided(players, state.r3.bonus ? 0 : state.settings.r3LineBonus);
}

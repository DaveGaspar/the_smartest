// The game reducer: (state, action, ctx) → (new state, effects). Pure: no I/O, no clocks,
// no randomness except through `ctx`.

import type { AdminAction, PlayerIntent } from '../schemas';
import type { GameContent, GameSettings, GameState, Lang, Points } from '../types';
import { audioCommand, stopAudio } from './audio';
import { type Ctx, type Effects, activePlayers, fail, getPlayer, newEffects } from './core';
import { decipherFinish, decipherGuess, decipherSkip, decipherStart } from './decipherRound';
import { joinPlayer, kickPlayer, renamePlayer } from './lobby';
import { computeStandings, refreshResults, revealAdvancement, setAdvance, tieUnresolved } from './results';
import { r1Answer, r1Finish, r1Next, r1Open, r1Regrade, r1Reveal, r1Skip } from './round1';
import {
  r2Advance,
  r2EndTurn,
  r2Finish,
  r2Judge,
  r2Mark,
  r2PickTopic,
  r2SkipQuestion,
  r2Start,
  r2StartTurn,
  r2TimeUp,
  r2Undo,
} from './round2';
import { r3Advance, r3Finish, r3Mark, r3PickCell, r3SkipQuestion, r3Start, r3Undo, winnerDecidedNow } from './round3';
import { computeScores } from './scores';
import { decideTie, finishTiebreak, startTiebreak, tiebreakAnswer, tiebreakAsk, tiebreakReveal } from './tiebreak';
import { addTime, clearTimer, expireTimer, pauseTimer, resumeTimer } from './timer';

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
    timerSeq: 0,
    rankings: {},
    display: { language: prep.language, showQr: false, holding: false, leaderboard: false, advertisedHost: null },
    audio: { questionId: null, playing: false, seq: 0, restartSeq: 0 },
    volume: { master: 0.9, music: 0.5, sfx: 0.8, muted: false },
    standings: null,
  };
}

const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

const ENDED = new Set(['WINNER', 'ABORTED']);

export function reduce(prev: GameState, action: EngineAction, ctx: Ctx): ReduceResult {
  const state = clone(prev);
  const fx = newEffects();

  switch (action.type) {
    case 'join':
      joinPlayer(state, fx, action.playerId, action.name, action.avatar, ctx.now);
      break;
    case 'admin':
      if (ENDED.has(state.phase) && !['display', 'volume', 'rename'].includes(action.action.type)) fail('errors.gameOver');
      reduceAdmin(state, fx, action.action, ctx);
      break;
    case 'player':
      reducePlayer(state, fx, action.playerId, action.intent, ctx);
      break;
    case 'timerExpired':
      onTimerExpired(state, fx, action.timerId, ctx);
      break;
    case 'audioEnded':
      if (state.audio.restartSeq === action.seq) {
        state.audio.playing = false;
        if (state.timer?.waitingForAudio) resumeTimer(state, ctx.now);
      }
      break;
    case 'restore':
      pauseTimer(state, ctx.now);
      state.audio.playing = false;
      break;
  }

  if (!ENDED.has(prev.phase) && ENDED.has(state.phase)) {
    state.endedAt = ctx.now;
    fx.finished = true;
  }
  state.version = prev.version + 1;
  return { state, effects: fx };
}

// ---------------------------------------------------------------------------
// Player intents
// ---------------------------------------------------------------------------

function reducePlayer(state: GameState, fx: Effects, playerId: string, intent: PlayerIntent, ctx: Ctx): void {
  const player = getPlayer(state, playerId);
  if (player.status === 'kicked') fail('errors.playerNotFound');
  switch (intent.type) {
    case 'r1Answer':
      return r1Answer(state, playerId, intent.questionId, intent.choice, ctx);
    case 'tbAnswer':
      return tiebreakAnswer(state, playerId, intent.questionId, intent.choice, ctx);
    case 'decipherGuess':
      fx.reply = { correct: decipherGuess(state, fx, playerId, intent.guess, ctx) };
      return;
    case 'pickTopic':
      return r2PickTopic(state, intent.topicId, playerId);
    case 'pickCell':
      return r3PickCell(state, fx, intent.cell, playerId, ctx);
  }
}

// ---------------------------------------------------------------------------
// Timers
// ---------------------------------------------------------------------------

function onTimerExpired(state: GameState, fx: Effects, timerId: number, ctx: Ctx): void {
  const kind = state.timer?.kind;
  if (!expireTimer(state, timerId)) return;
  // Timers only close answer windows; the admin drives everything else.
  switch (kind) {
    case 'r1':
      state.r1.closed = true;
      fx.cues.push({ name: 'timesUp' });
      break;
    case 'tiebreak':
      if (state.tiebreak) state.tiebreak.closed = true;
      fx.cues.push({ name: 'timesUp' });
      break;
    case 'decipher':
      state.decipher.closed = true;
      fx.cues.push({ name: 'timesUp' });
      break;
    case 'r2':
      r2TimeUp(state, fx, ctx);
      break;
    case 'r2judge':
      if (state.r2.turn?.stage === 'judging') r2EndTurn(state);
      break;
    case 'r3':
      fx.cues.push({ name: 'timesUp' });
      break;
  }
}

// ---------------------------------------------------------------------------
// Admin actions
// ---------------------------------------------------------------------------

function reduceAdmin(state: GameState, fx: Effects, action: AdminAction, ctx: Ctx): void {
  switch (action.type) {
    case 'next':
      if (action.phase !== state.phase) fail('errors.staleAction');
      return next(state, fx, ctx);
    case 'timer':
      if (action.op === 'pause') pauseTimer(state, ctx.now);
      else if (action.op === 'resume' || action.op === 'start') resumeTimer(state, ctx.now);
      else {
        const wasExpired = state.timer?.expired;
        addTime(state, action.ms ?? 10_000, ctx.now);
        if (wasExpired) reopenWindow(state);
      }
      return;
    case 'skipQuestion':
      return skipQuestion(state, fx, ctx);
    case 'endRoundEarly':
      return endRoundEarly(state, fx);
    case 'abort':
      clearTimer(state);
      stopAudio(state);
      state.phase = 'ABORTED';
      state.standings = computeStandings(state);
      fx.log.push({ type: 'abort', payload: {} });
      return;
    case 'display':
      Object.assign(state.display, action.patch);
      return;
    case 'volume':
      Object.assign(state.volume, action.patch);
      return;
    case 'audio':
      audioCommand(state, action.op);
      return;
    case 'regrade':
      return r1Regrade(state, fx, action.questionId, action.correctIndex);
    case 'scoreAdjust':
    case 'scoreSet': {
      getPlayer(state, action.playerId);
      const adj = state.adjustments[action.round];
      const current = computeScores(state)[action.playerId]?.[action.round] ?? 0;
      const delta = action.type === 'scoreAdjust' ? action.delta : action.value - current;
      adj[action.playerId] = (adj[action.playerId] ?? 0) + delta;
      fx.log.push({ type: action.type, payload: { playerId: action.playerId, round: action.round, delta } });
      afterScoreChange(state);
      return;
    }
    case 'kick':
      kickPlayer(state, fx, action.playerId);
      afterScoreChange(state);
      return;
    case 'rename':
      return renamePlayer(state, fx, action.playerId, action.name);
    case 'setAdvance':
      return setAdvance(state, fx, action.playerId, action.advance);
    case 'clearOverride':
      if (state.results) state.results.override = null;
      return;
    case 'undo':
      if (state.phase.startsWith('R2')) return r2Undo(state, fx);
      if (state.phase.startsWith('R3')) return r3Undo(state, fx);
      fail('errors.nothingToUndo');
      return;
    case 'r2Mark':
      return r2Mark(state, fx, action.result);
    case 'r2Judge':
      return r2Judge(state, fx, action.correct);
    case 'pickTopic':
      return r2PickTopic(state, action.topicId, null);
    case 'pickCell':
      return r3PickCell(state, fx, action.cell, null, ctx);
    case 'r3Mark':
      return r3Mark(state, fx, action.correct);
    case 'endGameDecided':
      if (!state.phase.startsWith('R3') || !winnerDecidedNow(state)) fail('errors.notDecided');
      fx.log.push({ type: 'endGameDecided', payload: {} });
      return r3Finish(state, fx);
    case 'tieDecide':
      return decideTie(state, fx, action.winners);
    case 'skipDecipher':
      return decipherSkip(state, fx);
  }
}

/** The contextual primary button. */
function next(state: GameState, fx: Effects, ctx: Ctx): void {
  switch (state.phase) {
    case 'LOBBY':
      if (activePlayers(state).length < 2) fail('errors.notEnoughPlayers');
      if (state.r1.questionIds.length === 0) fail('errors.noQuestions');
      state.phase = 'R1_INTRO';
      state.display.showQr = false;
      fx.cues.push({ name: 'roundIntro' });
      return;
    case 'R1_INTRO':
      return r1Open(state, fx, 0, ctx);
    case 'R1_QUESTION':
      return r1Reveal(state, fx);
    case 'R1_REVEAL':
      return r1Next(state, fx, ctx);
    case 'R1_RESULTS':
    case 'R2_RESULTS':
    case 'R3_RESULTS':
      return nextFromResults(state, fx);
    case 'TIEBREAK_INTRO':
      return tiebreakAsk(state, fx, ctx);
    case 'TIEBREAK_QUESTION':
      return tiebreakReveal(state, fx);
    case 'TIEBREAK_REVEAL':
      if (state.tiebreak?.done) return finishTiebreak(state, state.tiebreak.winners);
      return tiebreakAsk(state, fx, ctx);
    case 'DECIPHER_INTRO':
      return decipherStart(state, fx, ctx);
    case 'DECIPHER':
      return decipherFinish(state, fx);
    case 'DECIPHER_RESULTS':
      state.phase = 'R2_INTRO';
      fx.cues.push({ name: 'roundIntro' });
      return;
    case 'R2_INTRO':
      return r2Start(state);
    case 'R2_TOPIC_PICK':
      fail('errors.waitingForPlayer');
      return;
    case 'R2_TURN': {
      const stage = state.r2.turn?.stage;
      if (stage === 'ready') return r2StartTurn(state, fx, ctx);
      return r2EndTurn(state);
    }
    case 'R2_TURN_END':
      return r2Advance(state, fx);
    case 'R3_INTRO':
      return r3Start(state);
    case 'R3_PICK':
    case 'R3_QUESTION':
      fail('errors.waitingForPlayer');
      return;
    case 'R3_RESULT':
    case 'R3_SCOREBOARD':
      return r3Advance(state, fx);
    case 'WINNER':
    case 'ABORTED':
      fail('errors.gameOver');
  }
}

function nextFromResults(state: GameState, fx: Effects): void {
  const res = state.results!;
  if (tieUnresolved(res)) return startTiebreak(state);
  if (!res.revealed) {
    revealAdvancement(state, fx);
    if (res.round === 'r3') {
      state.standings = computeStandings(state);
      state.phase = 'WINNER';
      fx.cues.push({ name: 'winner' });
    }
    return;
  }
  const nextPhase = { r1: 'DECIPHER_INTRO', r2: 'R3_INTRO', r3: 'WINNER' } as const;
  state.phase = nextPhase[res.round];
  state.results = null;
  fx.cues.push({ name: 'roundIntro' });
}

function skipQuestion(state: GameState, fx: Effects, ctx: Ctx): void {
  switch (state.phase) {
    case 'R1_QUESTION':
    case 'R1_REVEAL':
      return r1Skip(state, fx, ctx);
    case 'R2_TURN':
      return r2SkipQuestion(state, fx);
    case 'R3_QUESTION':
      return r3SkipQuestion(state, fx, ctx);
    case 'TIEBREAK_QUESTION':
      return tiebreakAsk(state, fx, ctx);
    default:
      fail('errors.notAvailable');
  }
}

function endRoundEarly(state: GameState, fx: Effects): void {
  const p = state.phase;
  fx.log.push({ type: 'endRoundEarly', payload: { phase: p } });
  if (p.startsWith('R1_') && p !== 'R1_RESULTS') return r1Finish(state, fx);
  if (p === 'DECIPHER_INTRO' || p === 'DECIPHER') return decipherFinish(state, fx);
  if (p.startsWith('R2_') && p !== 'R2_RESULTS') return r2Finish(state, fx);
  if (p.startsWith('R3_') && p !== 'R3_RESULTS') return r3Finish(state, fx);
  fail('errors.notAvailable');
}

/** Adding time after expiry re-opens the matching answer window. */
function reopenWindow(state: GameState): void {
  switch (state.timer?.kind) {
    case 'r1':
      if (state.phase === 'R1_QUESTION') state.r1.closed = false;
      break;
    case 'tiebreak':
      if (state.phase === 'TIEBREAK_QUESTION' && state.tiebreak) state.tiebreak.closed = false;
      break;
    case 'decipher':
      if (state.phase === 'DECIPHER') state.decipher.closed = false;
      break;
  }
}

/** Score changes can move the cutoff or decide the final. */
function afterScoreChange(state: GameState): void {
  refreshResults(state);
  if (state.phase.startsWith('R3')) state.r3.decided = winnerDecidedNow(state);
}

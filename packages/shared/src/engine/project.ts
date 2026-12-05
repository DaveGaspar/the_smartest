// Role-filtered projections. Every view is built field by field so nothing secret leaks by accident:
// players and the dashboard never get correct answers, host notes or the decipher word before the reveal.

import { PLAYER_COLORS } from '../constants';
import type { GameQuestion, GameState, I18nMessage, PlayerColor, Scores } from '../types';
import type {
  AdminState,
  PlayerMe,
  PlayerState,
  PublicDecipher,
  PublicPlayer,
  PublicQuestion,
  PublicR1,
  PublicR2,
  PublicR3,
  PublicState,
  PublicTiebreak,
  RuntimeInfo,
} from '../views';
import { decipherCode, decipherWord } from './decipherRound';
import { primaryAction } from './primary';
import { r1Counts, r1CurrentId } from './round1';
import { r2ActivePlayer, r2AvailableTopics, r2TurnScore } from './round2';
import { r3ActivePlayer, r3CellOpen, r3TotalTurns } from './round3';
import { computeScores } from './scores';
import { isFastestMode } from './tiebreak';
import { R2_MIN_TOPIC_QUESTIONS } from '../constants';

export function publicQuestion(q: GameQuestion | undefined | null): PublicQuestion | null {
  if (!q) return null;
  return {
    id: q.id,
    kind: q.kind,
    topicId: q.topicId,
    points: q.points,
    text_hy: q.text_hy,
    text_en: q.text_en,
    options_hy: q.options_hy,
    options_en: q.options_en,
    imagePath: q.imagePath,
    audioPath: q.audioPath,
    audioStartSec: q.audioStartSec,
    audioEndSec: q.audioEndSec,
    timerStartsAfterAudio: q.timerStartsAfterAudio,
  };
}

export function colorOf(state: GameState, playerId: string): PlayerColor | null {
  const idx = state.r3.finalists.indexOf(playerId);
  return idx >= 0 ? (PLAYER_COLORS[idx] ?? null) : null;
}

const ZERO: Scores = { r1: 0, r2: 0, r3: 0 };
const q = (state: GameState, id: string | null | undefined) => (id ? state.content.questions[id] : undefined);

function projectR1(state: GameState): PublicR1 | null {
  if (state.phase !== 'R1_QUESTION' && state.phase !== 'R1_REVEAL') return null;
  const qid = r1CurrentId(state);
  const reveal = state.phase === 'R1_REVEAL' && qid ? state.content.questions[qid] : undefined;
  return {
    index: state.r1.index,
    total: state.r1.questionIds.length,
    question: publicQuestion(q(state, qid)),
    answered: Object.keys(state.r1.answers[qid ?? ''] ?? {}),
    eligible: state.players.filter((p) => p.status === 'active').length,
    closed: state.r1.closed,
    reveal: reveal && reveal.correctIndex !== null ? { correctIndex: reveal.correctIndex, counts: r1Counts(state, reveal.id) } : null,
  };
}

function projectTiebreak(state: GameState): PublicTiebreak | null {
  const tb = state.tiebreak;
  if (!tb || !state.phase.startsWith('TIEBREAK')) return null;
  const question = q(state, tb.questionId);
  const revealed = state.phase === 'TIEBREAK_REVEAL' && question && question.correctIndex !== null;
  return {
    round: tb.round,
    contenders: tb.contenders,
    slots: tb.slots,
    winners: tb.winners,
    asked: tb.asked,
    question: state.phase === 'TIEBREAK_INTRO' ? null : publicQuestion(question),
    answered: Object.keys(tb.answers),
    closed: tb.closed,
    fastestMode: isFastestMode(tb),
    reveal: revealed ? { correctIndex: question.correctIndex!, correct: tb.lastCorrect, advanced: tb.lastAdvanced } : null,
    done: tb.done,
  };
}

function projectDecipher(state: GameState): PublicDecipher | null {
  if (!state.phase.startsWith('DECIPHER')) return null;
  const d = state.decipher;
  const lang = d.lang ?? state.display.language;
  const started = state.phase !== 'DECIPHER_INTRO' && !!d.lang;
  return {
    lang,
    code: started ? decipherCode(state) : null,
    length: started ? [...decipherWord(state, lang)].length : 0,
    hint_hy: started ? d.hint_hy : null,
    hint_en: started ? d.hint_en : null,
    solves: d.solves,
    closed: d.closed,
    skipped: d.skipped,
    word: state.phase === 'DECIPHER_RESULTS' && d.lang ? decipherWord(state, d.lang) : null,
    order: state.phase === 'DECIPHER_RESULTS' ? d.order : null,
  };
}

function projectR2(state: GameState): PublicR2 | null {
  if (!state.phase.startsWith('R2')) return null;
  const r2 = state.r2;
  const turn = r2.turn;
  const turnScores: Record<string, number[]> = {};
  for (const id of r2.order) turnScores[id] = r2.circles.map((_, c) => r2TurnScore(state, id, c));
  return {
    circles: r2.circles.map((topics, c) =>
      topics.map((topicId) => ({ topicId, pickedBy: r2.picks.find((p) => p.circle === c && p.topicId === topicId)?.playerId ?? null })),
    ),
    circle: r2.circle,
    slot: r2.slot,
    order: r2.order,
    activePlayer: state.phase === 'R2_INTRO' || state.phase === 'R2_RESULTS' ? null : r2ActivePlayer(state),
    turn: turn
      ? {
          playerId: turn.playerId,
          topicId: turn.topicId,
          stage: turn.stage,
          score: r2TurnScore(state, turn.playerId, turn.circle),
          answered: r2.marks.filter((m) => m.playerId === turn.playerId && m.circle === turn.circle).length,
          question: state.settings.r2ShowQuestionOnDashboard && turn.stage !== 'done' ? publicQuestion(q(state, turn.questionId)) : null,
        }
      : null,
    turnScores,
  };
}

function projectR3(state: GameState): PublicR3 | null {
  if (!state.phase.startsWith('R3') && state.phase !== 'WINNER') return null;
  if (state.r3.finalists.length === 0) return null;
  const r3 = state.r3;
  const last = r3.history[r3.history.length - 1];
  const lastQ = last ? q(state, last.questionId) : undefined;
  return {
    finalists: r3.finalists.map((id, i) => ({ id, color: PLAYER_COLORS[i] ?? 'green' })),
    size: r3.size,
    rows: r3.rows,
    cells: r3.cells.map((c, i) => ({ points: c.points, owner: c.owner, open: r3CellOpen(state, i) })),
    active: r3.active,
    activePlayer: state.phase === 'R3_PICK' || state.phase === 'R3_QUESTION' ? r3ActivePlayer(state) : null,
    turn: r3.turn,
    totalTurns: r3TotalTurns(state),
    question: state.phase === 'R3_QUESTION' && r3.active !== null ? publicQuestion(q(state, r3.cells[r3.active]?.questionId)) : null,
    lastResult:
      state.phase === 'R3_RESULT' && last
        ? {
            cell: last.cell,
            playerId: last.playerId,
            correct: last.correct,
            points: r3.cells[last.cell]?.points ?? 0,
            answer_hy: lastQ?.answer_hy ?? lastQ?.options_hy?.[lastQ.correctIndex ?? -1] ?? null,
            answer_en: lastQ?.answer_en ?? lastQ?.options_en?.[lastQ.correctIndex ?? -1] ?? null,
            bonus: last.bonus,
          }
        : null,
    bonus: r3.bonus,
    bonusPoints: state.settings.r3LineBonus,
    lineLength: state.settings.r3LineLength,
  };
}

export function toPublicState(state: GameState, rt: RuntimeInfo): PublicState {
  const scores = computeScores(state);
  const players: PublicPlayer[] = state.players
    .filter((p) => p.status !== 'kicked')
    .map((p) => ({
      id: p.id,
      name: p.name,
      avatar: p.avatar,
      status: p.status,
      eliminatedAfter: p.eliminatedAfter,
      online: rt.online.has(p.id),
      color: colorOf(state, p.id),
      scores: scores[p.id] ?? ZERO,
    }));

  const audioQ = q(state, state.audio.questionId);

  return {
    gameId: state.id,
    version: state.version,
    phase: state.phase,
    title: { hy: state.settings.appTitle_hy, en: state.settings.appTitle_en },
    wifiHint: { hy: state.settings.wifiHint_hy, en: state.settings.wifiHint_en },
    joinHost: rt.joinHost,
    publicUrl: rt.publicUrl,
    display: { ...state.display },
    volume: { ...state.volume },
    audio: {
      ...state.audio,
      src: audioQ?.audioPath ?? null,
      startSec: audioQ?.audioStartSec ?? null,
      endSec: audioQ?.audioEndSec ?? null,
    },
    players,
    topics: state.content.topics,
    timer: state.timer ? { ...state.timer } : null,
    r1: projectR1(state),
    results: state.results ? { ...state.results } : null,
    tiebreak: projectTiebreak(state),
    decipher: projectDecipher(state),
    r2: projectR2(state),
    r3: projectR3(state),
    standings: state.standings,
    counts: {
      r1Questions: state.r1.questionIds.length,
      r1Advance: state.settings.r1Advance,
      r2Advance: state.settings.r2Advance,
      r2TurnSec: state.settings.r2TurnSec,
      r2Circles: state.r2.circles.length,
      r3TurnsPerPlayer: state.settings.r3TurnsPerPlayer,
      r3LineLength: state.settings.r3LineLength,
      r3LineBonus: state.settings.r3LineBonus,
      maxPlayers: state.settings.maxPlayers,
    },
  };
}

function projectMe(state: GameState, playerId: string, scores: Scores): PlayerMe {
  const player = state.players.find((p) => p.id === playerId)!;
  const r1q = r1CurrentId(state);
  const r1Answer = r1q ? state.r1.answers[r1q]?.[playerId] : undefined;
  const r1Q = q(state, r1q);
  const tb = state.tiebreak;
  const tbAnswer = tb?.answers[playerId];
  const solveIdx = state.decipher.solves.findIndex((s) => s.playerId === playerId);
  const active = player.status === 'active';
  const r2Mine = state.phase === 'R2_TOPIC_PICK' || state.phase === 'R2_TURN' || state.phase === 'R2_TURN_END' ? r2ActivePlayer(state) === playerId : false;
  const r3Mine = (state.phase === 'R3_PICK' || state.phase === 'R3_QUESTION') && r3ActivePlayer(state) === playerId;
  return {
    id: player.id,
    name: player.name,
    avatar: player.avatar,
    status: player.status,
    color: colorOf(state, player.id),
    scores,
    r1: {
      choice: r1Answer?.choice ?? null,
      correct: state.phase === 'R1_REVEAL' && r1Q ? (r1Answer ? r1Answer.choice === r1Q.correctIndex : false) : null,
    },
    tiebreak: {
      eligible: !!tb && (tb.contenders.includes(playerId) || tb.winners.includes(playerId)),
      choice: tbAnswer?.choice ?? null,
      correct: state.phase === 'TIEBREAK_REVEAL' && tb ? tb.lastCorrect.includes(playerId) : null,
      advanced: !!tb && tb.winners.includes(playerId),
    },
    decipher: {
      playing: active && state.phase === 'DECIPHER',
      solved: solveIdx >= 0,
      rank: solveIdx >= 0 ? solveIdx + 1 : null,
      attempts: state.decipher.attempts[playerId] ?? 0,
    },
    r2: {
      myTurn: active && r2Mine,
      canPick: active && r2Mine && state.phase === 'R2_TOPIC_PICK',
      availableTopics: active && r2Mine && state.phase === 'R2_TOPIC_PICK' ? r2AvailableTopics(state) : [],
    },
    r3: { myTurn: active && r3Mine, canPick: active && r3Mine && state.phase === 'R3_PICK' },
    place: state.standings ? state.standings.indexOf(player.id) + 1 || null : null,
  };
}

export function toPlayerState(state: GameState, playerId: string | null, rt: RuntimeInfo): PlayerState {
  const pub = toPublicState(state, rt);
  const player = playerId ? state.players.find((p) => p.id === playerId && p.status !== 'kicked') : undefined;
  if (!player) return { ...pub, me: null };
  return { ...pub, me: projectMe(state, player.id, computeScores(state)[player.id] ?? ZERO) };
}

function warnings(state: GameState): I18nMessage[] {
  const out: I18nMessage[] = [];
  const active = state.players.filter((p) => p.status === 'active').length;
  if (state.phase === 'LOBBY' && active > 0 && active <= state.settings.r1Advance) {
    out.push({ key: 'admin.warn.skipR1Elimination', params: { count: active } });
  }
  if (state.results?.skipped && !state.results.revealed) out.push({ key: 'admin.warn.eliminationSkipped' });
  if (state.phase.startsWith('TIEBREAK') && state.tiebreakPool.length === 0) out.push({ key: 'admin.warn.noTiebreakQuestions' });
  if (state.phase.startsWith('R2') && state.r2.turn) {
    const left = state.r2.pools[state.r2.turn.topicId]?.length ?? 0;
    if (left < 3) out.push({ key: 'admin.warn.topicRunningOut', params: { count: left } });
  }
  if (state.phase === 'R2_INTRO') {
    for (const c of state.r2.circles) {
      for (const t of c) {
        const left = state.r2.pools[t]?.length ?? 0;
        if (left < R2_MIN_TOPIC_QUESTIONS) {
          const topic = state.content.topics[t];
          out.push({ key: 'admin.warn.topicSmall', params: { topic: topic?.name_hy ?? t, count: left } });
        }
      }
    }
  }
  return out;
}

function nextQuestionPreview(state: GameState): GameQuestion | null {
  if (state.phase.startsWith('R1')) return q(state, state.r1.questionIds[state.r1.index + 1]) ?? null;
  if (state.phase === 'R2_TURN' && state.r2.turn) return q(state, state.r2.pools[state.r2.turn.topicId]?.[0]) ?? null;
  return null;
}

export function toAdminState(state: GameState, rt: RuntimeInfo): AdminState {
  return {
    game: state,
    scores: computeScores(state),
    online: [...rt.online],
    dashboards: rt.dashboards,
    joinHost: rt.joinHost,
    publicUrl: rt.publicUrl,
    lanHosts: rt.lanHosts,
    primary: primaryAction(state),
    warnings: warnings(state),
    winnerDecided: state.r3.decided && ['R3_RESULT', 'R3_PICK', 'R3_SCOREBOARD'].includes(state.phase),
    nextQuestion: nextQuestionPreview(state),
  };
}

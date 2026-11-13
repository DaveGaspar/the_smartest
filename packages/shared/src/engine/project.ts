// Role-filtered projections. Build every view field by field so nothing secret leaks by accident.

import { PLAYER_COLORS } from '../constants';
import type { GameQuestion, GameState, PlayerColor } from '../types';
import type {
  AdminState,
  PlayerState,
  PublicPlayer,
  PublicQuestion,
  PublicState,
  RuntimeInfo,
} from '../views';
import { computeScores } from './scores';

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
      scores: scores[p.id] ?? { r1: 0, r2: 0, r3: 0 },
    }));

  const audioQ = state.audio.questionId ? state.content.questions[state.audio.questionId] : undefined;

  return {
    gameId: state.id,
    version: state.version,
    phase: state.phase,
    title: { hy: state.settings.appTitle_hy, en: state.settings.appTitle_en },
    wifiHint: { hy: state.settings.wifiHint_hy, en: state.settings.wifiHint_en },
    joinHost: rt.joinHost,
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
    r1: null,
    results: state.results ? { ...state.results } : null,
    tiebreak: null,
    decipher: null,
    r2: null,
    r3: null,
    standings: state.standings,
    counts: {
      r1Questions: state.r1.questionIds.length,
      r1Advance: state.settings.r1Advance,
      r2Advance: state.settings.r2Advance,
      r3TurnsPerPlayer: state.settings.r3TurnsPerPlayer,
      r2Circles: state.r2.circles.length,
    },
  };
}

export function toPlayerState(state: GameState, playerId: string | null, rt: RuntimeInfo): PlayerState {
  const pub = toPublicState(state, rt);
  const player = playerId ? state.players.find((p) => p.id === playerId && p.status !== 'kicked') : undefined;
  if (!player) return { ...pub, me: null };
  const scores = computeScores(state)[player.id] ?? { r1: 0, r2: 0, r3: 0 };
  return {
    ...pub,
    me: {
      id: player.id,
      name: player.name,
      avatar: player.avatar,
      status: player.status,
      color: colorOf(state, player.id),
      scores,
      r1: { choice: null, correct: null },
      tiebreak: { eligible: false, choice: null, correct: null, advanced: false },
      decipher: { playing: false, solved: false, rank: null, attempts: 0 },
      r2: { myTurn: false, canPick: false, availableTopics: [] },
      r3: { myTurn: false, canPick: false },
      place: state.standings ? state.standings.indexOf(player.id) + 1 || null : null,
    },
  };
}

export function toAdminState(state: GameState, rt: RuntimeInfo): AdminState {
  return {
    game: state,
    scores: computeScores(state),
    online: [...rt.online],
    dashboards: rt.dashboards,
    joinHost: rt.joinHost,
    lanHosts: rt.lanHosts,
    primary: null,
    warnings: [],
    winnerDecided: false,
    nextQuestion: null,
  };
}

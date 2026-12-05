// Role-filtered views of the game state. The server builds these with engine/project.ts.
// Public views (dashboard, players) never contain correct answers, host notes or the
// decipher word before the matching reveal.

import type {
  AudioState,
  DisplayState,
  GameQuestion,
  GameState,
  GameTopic,
  I18nMessage,
  Lang,
  Phase,
  PlayerColor,
  PlayerStatus,
  Points,
  RoundResults,
  ScoreRound,
  Scores,
  TimerState,
  VolumeState,
} from './types';

/** Question without the answer key or host notes. */
export type PublicQuestion = Omit<
  GameQuestion,
  'correctIndex' | 'answer_hy' | 'answer_en' | 'hostNote_hy' | 'hostNote_en'
>;

export interface PublicPlayer {
  id: string;
  name: string;
  avatar: string;
  status: PlayerStatus;
  eliminatedAfter: ScoreRound | null;
  online: boolean;
  color: PlayerColor | null;
  scores: Scores;
}

export interface PublicR1 {
  index: number;
  total: number;
  question: PublicQuestion | null;
  answered: string[];
  eligible: number;
  closed: boolean;
  reveal: { correctIndex: number; counts: number[] } | null;
}

export interface PublicTiebreak {
  round: ScoreRound;
  contenders: string[];
  slots: number;
  winners: string[];
  asked: number;
  question: PublicQuestion | null;
  answered: string[];
  closed: boolean;
  fastestMode: boolean;
  reveal: { correctIndex: number; correct: string[]; advanced: string[] } | null;
  done: boolean;
}

export interface PublicDecipher {
  lang: Lang | null;
  code: number[] | null;
  length: number;
  hint_hy: string | null;
  hint_en: string | null;
  solves: { playerId: string; ms: number }[];
  closed: boolean;
  skipped: boolean;
  /** Revealed at the results. */
  word: string | null;
  order: string[] | null;
}

export interface PublicR2Topic {
  topicId: string;
  pickedBy: string | null;
}

export interface PublicR2 {
  circles: PublicR2Topic[][];
  circle: number;
  slot: number;
  order: string[];
  activePlayer: string | null;
  turn: {
    playerId: string;
    topicId: string;
    stage: 'ready' | 'running' | 'judging' | 'done';
    score: number;
    answered: number;
    question: PublicQuestion | null;
  } | null;
  /** Correct answers per player per circle. */
  turnScores: Record<string, number[]>;
}

export interface PublicR3Cell {
  points: Points;
  owner: string | null;
  open: boolean;
}

export interface PublicR3 {
  finalists: { id: string; color: PlayerColor }[];
  size: number;
  rows: string[];
  cells: PublicR3Cell[];
  active: number | null;
  activePlayer: string | null;
  turn: number;
  totalTurns: number;
  question: PublicQuestion | null;
  lastResult: {
    cell: number;
    playerId: string;
    correct: boolean;
    points: number;
    answer_hy: string | null;
    answer_en: string | null;
    bonus: boolean;
  } | null;
  bonus: { playerId: string; cells: number[] } | null;
  bonusPoints: number;
  lineLength: number;
}

export interface PublicAudio extends AudioState {
  src: string | null;
  startSec: number | null;
  endSec: number | null;
}

export interface PublicState {
  gameId: string;
  version: number;
  phase: Phase;
  title: { hy: string; en: string };
  wifiHint: { hy: string; en: string };
  /** LAN host (IP) to advertise in the join QR code; the client adds its own port. */
  joinHost: string;
  /** PUBLIC_URL from .env: when set, players join there instead of the LAN host. */
  publicUrl: string | null;
  display: DisplayState;
  volume: VolumeState;
  audio: PublicAudio;
  players: PublicPlayer[];
  topics: Record<string, GameTopic>;
  timer: TimerState | null;
  r1: PublicR1 | null;
  results: RoundResults | null;
  tiebreak: PublicTiebreak | null;
  decipher: PublicDecipher | null;
  r2: PublicR2 | null;
  r3: PublicR3 | null;
  standings: string[] | null;
  counts: {
    r1Questions: number;
    r1Advance: number;
    r2Advance: number;
    r2TurnSec: number;
    r2Circles: number;
    r3TurnsPerPlayer: number;
    r3LineLength: number;
    r3LineBonus: number;
    maxPlayers: number;
  };
}

export type DashboardState = PublicState;

export interface PlayerMe {
  id: string;
  name: string;
  avatar: string;
  status: PlayerStatus;
  color: PlayerColor | null;
  scores: Scores;
  r1: { choice: number | null; correct: boolean | null };
  tiebreak: { eligible: boolean; choice: number | null; correct: boolean | null; advanced: boolean };
  decipher: { playing: boolean; solved: boolean; rank: number | null; attempts: number };
  r2: { myTurn: boolean; canPick: boolean; availableTopics: string[] };
  r3: { myTurn: boolean; canPick: boolean };
  place: number | null;
}

export interface PlayerState extends PublicState {
  me: PlayerMe | null;
}

export interface PrimaryAction {
  key: string;
  enabled: boolean;
}

export interface AdminState {
  game: GameState;
  scores: Record<string, Scores>;
  online: string[];
  dashboards: number;
  /** LAN host (IP) to advertise in the join QR code; the client adds its own port. */
  joinHost: string;
  /** PUBLIC_URL from .env: when set, players join there instead of the LAN host. */
  publicUrl: string | null;
  lanHosts: string[];
  primary: PrimaryAction | null;
  warnings: I18nMessage[];
  /** R3: nobody can catch the leader any more. */
  winnerDecided: boolean;
  /** Next question preview (R1/R3/R2). */
  nextQuestion: GameQuestion | null;
}

export interface RuntimeInfo {
  online: ReadonlySet<string>;
  dashboards: number;
  /** LAN host (IP) to advertise in the join QR code; the client adds its own port. */
  joinHost: string;
  /** PUBLIC_URL from .env: when set, players join there instead of the LAN host. */
  publicUrl: string | null;
  lanHosts: string[];
  /** Base URL for uploaded media. */
  uploadsBase: string;
}

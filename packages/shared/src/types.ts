// Domain types shared by the server, the client and the pure engine.

export type Lang = 'hy' | 'en';
export type Role = 'admin' | 'dashboard' | 'player';
export type QuestionKind = 'mc' | 'open';
export type RoundTag = 'r1' | 'r2' | 'r3' | 'tiebreak';
export type ScoreRound = 'r1' | 'r2' | 'r3';
export type Points = 1 | 2 | 3;
export type PlayerColor = 'red' | 'yellow' | 'blue' | 'green';

/** An i18n key plus parameters. Used for every server → client message. */
export interface I18nMessage {
  key: string;
  params?: Record<string, string | number>;
}

// ---------------------------------------------------------------------------
// Content (question bank)
// ---------------------------------------------------------------------------

export interface Topic {
  id: string;
  name_hy: string;
  name_en: string;
  emoji: string | null;
  isDemo: boolean;
  createdAt: number;
}

/** Media + text of a question. Shared by the bank and the frozen in-game copy. */
export interface QuestionBody {
  kind: QuestionKind;
  topicId: string | null;
  points: Points;
  text_hy: string;
  text_en: string;
  /** Four options for `mc`, null for `open`. */
  options_hy: string[] | null;
  options_en: string[] | null;
  correctIndex: number | null;
  answer_hy: string | null;
  answer_en: string | null;
  hostNote_hy: string | null;
  hostNote_en: string | null;
  imagePath: string | null;
  audioPath: string | null;
  audioStartSec: number | null;
  audioEndSec: number | null;
  timerStartsAfterAudio: boolean;
}

export interface Question extends QuestionBody {
  id: string;
  rounds: RoundTag[];
  timesUsed: number;
  lastUsedAt: number | null;
  isDemo: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface DecipherWord {
  id: string;
  word_hy: string;
  word_en: string;
  hint_hy: string | null;
  hint_en: string | null;
  timesUsed: number;
  isDemo: boolean;
  createdAt: number;
}

// ---------------------------------------------------------------------------
// Settings
// ---------------------------------------------------------------------------

export interface GameSettings {
  maxPlayers: number;
  r1QuestionCount: number;
  r1TimerSec: number;
  r1AutoCloseWhenAllAnswered: boolean;
  r1Advance: number;
  decipherTimeLimitSec: number;
  r2TopicsPerCircle: number;
  r2Circles: number;
  r2TurnSec: number;
  r2ShowQuestionOnDashboard: boolean;
  r2Advance: number;
  r3TurnsPerPlayer: number;
  r3GridSize: number;
  r3QuestionTimerSec: number;
  r3LineLength: number;
  r3LineBonus: number;
  tiebreakTimerSec: number;
  carryScoresBetweenRounds: boolean;
  appTitle_hy: string;
  appTitle_en: string;
  wifiHint_hy: string;
  wifiHint_en: string;
}

// ---------------------------------------------------------------------------
// Game state (server-authoritative, persisted)
// ---------------------------------------------------------------------------

export type Phase =
  | 'LOBBY'
  | 'R1_INTRO'
  | 'R1_QUESTION'
  | 'R1_REVEAL'
  | 'R1_RESULTS'
  | 'TIEBREAK_INTRO'
  | 'TIEBREAK_QUESTION'
  | 'TIEBREAK_REVEAL'
  | 'DECIPHER_INTRO'
  | 'DECIPHER'
  | 'DECIPHER_RESULTS'
  | 'R2_INTRO'
  | 'R2_TOPIC_PICK'
  | 'R2_TURN'
  | 'R2_TURN_END'
  | 'R2_RESULTS'
  | 'R3_INTRO'
  | 'R3_PICK'
  | 'R3_QUESTION'
  | 'R3_RESULT'
  | 'R3_SCOREBOARD'
  | 'R3_RESULTS'
  | 'WINNER'
  | 'ABORTED';

export type PlayerStatus = 'active' | 'eliminated' | 'kicked';

export interface Player {
  id: string;
  name: string;
  avatar: string;
  joinedAt: number;
  status: PlayerStatus;
  /** The round after which the player was eliminated. */
  eliminatedAfter: ScoreRound | null;
}

/** A question frozen into the game at setup, so bank edits can't break a running game. */
export interface GameQuestion extends QuestionBody {
  id: string;
}

export interface GameTopic {
  id: string;
  name_hy: string;
  name_en: string;
  emoji: string | null;
}

export interface GameContent {
  questions: Record<string, GameQuestion>;
  topics: Record<string, GameTopic>;
}

export type TimerKind = 'r1' | 'tiebreak' | 'decipher' | 'r2' | 'r2judge' | 'r3';

export interface TimerState {
  /** Increments on every new timer so stale expirations are ignored. */
  id: number;
  kind: TimerKind;
  durationMs: number;
  running: boolean;
  /** Epoch ms when it runs out, while running. */
  deadline: number | null;
  /** Remaining ms while paused or waiting. */
  remainingMs: number;
  /** Waiting for the question audio to finish before starting. */
  waitingForAudio: boolean;
  expired: boolean;
}

export interface TimedAnswer {
  choice: number;
  /** Server time of the answer, ms since the window opened. */
  ms: number;
}

export interface R1State {
  questionIds: string[];
  /** Index of the current question, -1 before the first. */
  index: number;
  /** Server time the current answer window opened. */
  openedAt: number | null;
  closed: boolean;
  answers: Record<string, Record<string, TimedAnswer>>;
  /** Questions that were revealed (and therefore scored). */
  revealed: string[];
  skipped: string[];
}

export interface RoundResults {
  round: ScoreRound;
  /** How many advance (1 for the final). */
  slots: number;
  /** Players in ranking order, best first. */
  ranking: string[];
  /** Players above the boundary: certain to advance. */
  sure: string[];
  /** Players tied at the boundary competing for `tieSlots`. Empty when there is no tie. */
  tied: string[];
  tieSlots: number;
  /** Winners of the tie-break, once played. */
  tieWinners: string[] | null;
  /** Manual advancement chosen by the admin; replaces the automatic one. */
  override: string[] | null;
  /** Too few players: the elimination step is skipped and everyone advances. */
  skipped: boolean;
  /** Advancement has been revealed and applied. */
  revealed: boolean;
}

export interface TieResolver {
  contenders: string[];
  slots: number;
  winners: string[];
  /** Questions asked so far in this tie-break. */
  asked: number;
  done: boolean;
}

export interface TiebreakState extends TieResolver {
  round: ScoreRound;
  questionId: string | null;
  openedAt: number | null;
  closed: boolean;
  answers: Record<string, TimedAnswer>;
  /** Contenders who answered the last question correctly (shown at the reveal). */
  lastCorrect: string[];
  /** Contenders who advanced on the last question. */
  lastAdvanced: string[];
}

export interface DecipherState {
  wordId: string | null;
  word_hy: string;
  word_en: string;
  hint_hy: string | null;
  hint_en: string | null;
  /** Locked when the decipher starts (the dashboard language at that moment). */
  lang: Lang | null;
  startedAt: number | null;
  closed: boolean;
  skipped: boolean;
  solves: { playerId: string; ms: number }[];
  attempts: Record<string, number>;
  /** Final order (best first), set at the results. */
  order: string[] | null;
}

export type R2MarkResult = 'correct' | 'wrong' | 'pass';

export interface R2Mark {
  playerId: string;
  topicId: string;
  circle: number;
  questionId: string;
  result: R2MarkResult;
}

export type R2TurnStage = 'ready' | 'running' | 'judging' | 'done';

export interface R2Turn {
  playerId: string;
  topicId: string;
  circle: number;
  stage: R2TurnStage;
  questionId: string | null;
}

export interface R2State {
  /** Topic ids per circle. */
  circles: string[][];
  /** Remaining question ids per topic, in draw order. */
  pools: Record<string, string[]>;
  /** Players in decipher order. */
  order: string[];
  circle: number;
  slot: number;
  picks: { circle: number; playerId: string; topicId: string }[];
  marks: R2Mark[];
  turn: R2Turn | null;
}

export interface R3Cell {
  points: Points;
  questionId: string | null;
  owner: string | null;
}

export interface R3HistoryEntry {
  turn: number;
  playerId: string;
  cell: number;
  questionId: string;
  correct: boolean;
  /** This capture completed the line bonus. */
  bonus: boolean;
  /** Spare question that replaced the cell's question after a wrong answer. */
  replacedWith: string | null;
}

export interface R3State {
  finalists: string[];
  size: number;
  /** Topic id per row. */
  rows: string[];
  /** Row-major, size × size. */
  cells: R3Cell[];
  /** Spare question ids per `${topicId}:${points}`. */
  spares: Record<string, string[]>;
  /** Completed turns. */
  turn: number;
  active: number | null;
  history: R3HistoryEntry[];
  bonus: { playerId: string; cells: number[] } | null;
  /** The admin has been offered "End game: winner decided". */
  decided: boolean;
}

export interface DisplayState {
  language: Lang;
  showQr: boolean;
  holding: boolean;
  leaderboard: boolean;
  /** LAN host (IP) advertised in the QR code. Null = the server's first LAN IP. */
  advertisedHost: string | null;
}

export interface AudioState {
  questionId: string | null;
  playing: boolean;
  /** Increments on every play/restart command so the dashboard can react. */
  seq: number;
  restartSeq: number;
}

export interface VolumeState {
  master: number;
  music: number;
  sfx: number;
  muted: boolean;
}

export interface GameState {
  id: string;
  version: number;
  createdAt: number;
  endedAt: number | null;
  settings: GameSettings;
  phase: Phase;
  players: Player[];
  content: GameContent;
  /** Bumped when frozen content changes (re-grade), so it can be persisted separately. */
  contentRev: number;
  tiebreakPool: string[];
  r1: R1State;
  decipher: DecipherState;
  r2: R2State;
  r3: R3State;
  results: RoundResults | null;
  tiebreak: TiebreakState | null;
  adjustments: Record<ScoreRound, Record<string, number>>;
  timer: TimerState | null;
  /** Last timer id handed out (ids never repeat within a game). */
  timerSeq: number;
  /** Final ranking of each round once its results are computed (best first). */
  rankings: Partial<Record<ScoreRound, string[]>>;
  display: DisplayState;
  audio: AudioState;
  volume: VolumeState;
  /** Final standings, best first. */
  standings: string[] | null;
}

export interface Scores {
  r1: number;
  r2: number;
  r3: number;
}

/** Short, transient signals for the dashboard (sounds and one-off animations). */
export type CueName =
  | 'join'
  | 'roundIntro'
  | 'questionAppear'
  | 'timesUp'
  | 'reveal'
  | 'correct'
  | 'wrong'
  | 'capture'
  | 'lineBonus'
  | 'winner'
  | 'solve';

export interface Cue {
  name: CueName;
  playerId?: string;
}

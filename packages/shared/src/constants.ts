import type { GameSettings, PlayerColor, Points } from './types';

export const LANGS = ['hy', 'en'] as const;
export const DEFAULT_LANG = 'hy';

/** Default game settings (§4). Editable in Admin → Settings. */
export const DEFAULT_SETTINGS: GameSettings = {
  maxPlayers: 12,
  r1QuestionCount: 18,
  r1TimerSec: 15,
  r1AutoCloseWhenAllAnswered: true,
  r1Advance: 6,
  decipherTimeLimitSec: 90,
  r2TopicsPerCircle: 6,
  r2Circles: 2,
  r2TurnSec: 60,
  r2ShowQuestionOnDashboard: true,
  r2Advance: 3,
  r3TurnsPerPlayer: 9,
  r3GridSize: 6,
  r3QuestionTimerSec: 30,
  r3LineLength: 5,
  r3LineBonus: 5,
  tiebreakTimerSec: 15,
  carryScoresBetweenRounds: false,
  appTitle_hy: 'Ամենախելացին',
  appTitle_en: 'The Brainiest',
  wifiHint_hy: '',
  wifiHint_en: '',
};

/** Smaller settings so the whole flow can be tried quickly. */
export const DEMO_PRESET: Partial<GameSettings> = {
  r1QuestionCount: 6,
  r1TimerSec: 12,
  r1Advance: 4,
  decipherTimeLimitSec: 60,
  r2TopicsPerCircle: 4,
  r2Circles: 1,
  r2TurnSec: 20,
  r2Advance: 3,
  r3TurnsPerPlayer: 3,
  r3QuestionTimerSec: 20,
};

export const PLAYER_COLORS: readonly PlayerColor[] = ['red', 'yellow', 'blue', 'green'];

export const PLAYER_COLOR_HEX: Record<PlayerColor, string> = {
  red: '#FF3B3B',
  yellow: '#FFC93C',
  blue: '#3BA7FF',
  green: '#3BFF8A',
};

/** Fixed set of avatar emoji players can choose from. */
export const AVATARS = [
  '🦊', '🐼', '🐯', '🦁', '🐸', '🐵', '🦄', '🐙',
  '🐧', '🦉', '🐨', '🐻', '🐶', '🐱', '🐰', '🐲',
  '🦖', '🐳', '🦋', '🐝', '🌟', '🚀', '⚽', '🎸',
] as const;

export const NAME_MAX_LENGTH = 20;

/** Points layout for one R3 row: 2 × 1, 2 × 2, 2 × 3 (decided). */
export const R3_ROW_POINTS: readonly Points[] = [1, 1, 2, 2, 3, 3];

/** Max points a single R3 turn can earn (used by the early-finish check). */
export const R3_MAX_CELL_POINTS = 3;

/** After this many tie-break questions without a resolution, the fastest correct answer decides. */
export const TIEBREAK_FASTEST_AFTER = 5;

/** Seconds the admin gets to judge the in-flight R2 answer when time runs out. */
export const R2_JUDGE_SEC = 5;

/** R2 warns when a chosen topic has fewer unused questions than this. */
export const R2_MIN_TOPIC_QUESTIONS = 25;

/** Scoreboard interlude after every this many turns per player in R3. */
export const R3_SCOREBOARD_EVERY = 3;

export const UPLOAD_LIMITS = {
  imageBytes: 5 * 1024 * 1024,
  audioBytes: 20 * 1024 * 1024,
  imageMimes: ['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/svg+xml'],
  audioMimes: ['audio/mpeg', 'audio/mp3', 'audio/ogg', 'audio/wav', 'audio/x-wav', 'audio/wave', 'audio/mp4', 'audio/x-m4a', 'audio/aac', 'audio/webm', 'audio/flac'],
} as const;

/** Letters of the four multiple-choice options. */
export const OPTION_LETTERS = ['A', 'B', 'C', 'D'] as const;

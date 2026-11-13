import { z } from 'zod';
import { AVATARS, NAME_MAX_LENGTH, PLAYER_COLORS } from './constants';
import { validateWord } from './engine/decipher';
import type { I18nMessage } from './types';

// Every validation message is an i18n key (see apps/client/src/i18n/translations.json → errors).

const reqText = (max = 2000) =>
  z.string({ error: 'errors.required' }).trim().min(1, 'errors.required').max(max, 'errors.tooLong');

/** Optional text: '' / whitespace / undefined all become null. */
const optText = (max = 2000) =>
  z
    .union([z.string(), z.null()])
    .optional()
    .transform((v) => {
      const t = v?.trim();
      return t ? t : null;
    })
    .pipe(z.string().max(max, 'errors.tooLong').nullable());

const optNumber = z
  .union([z.number(), z.null()])
  .optional()
  .transform((v) => (v === undefined || v === null || Number.isNaN(v) ? null : v))
  .pipe(z.number().min(0, 'errors.invalidNumber').nullable());

export const langSchema = z.enum(['hy', 'en']);
export const roundTagSchema = z.enum(['r1', 'r2', 'r3', 'tiebreak']);
export const scoreRoundSchema = z.enum(['r1', 'r2', 'r3']);
export const idSchema = z.string().min(1).max(64);

// ---------------------------------------------------------------------------
// Content
// ---------------------------------------------------------------------------

export const topicInputSchema = z.object({
  name_hy: reqText(80),
  name_en: reqText(80),
  emoji: optText(16),
  isDemo: z.boolean().default(false),
});
export type TopicInput = z.output<typeof topicInputSchema>;

export const questionInputSchema = z
  .object({
    kind: z.enum(['mc', 'open'], { error: 'errors.invalidKind' }),
    rounds: z
      .array(roundTagSchema)
      .min(1, 'errors.roundsRequired')
      .transform((r) => [...new Set(r)]),
    topicId: z
      .union([z.string(), z.null()])
      .optional()
      .transform((v) => v || null),
    points: z.coerce.number().int('errors.invalidPoints').min(1, 'errors.invalidPoints').max(3, 'errors.invalidPoints').default(1),
    text_hy: reqText(),
    text_en: reqText(),
    options_hy: z.array(z.string().trim().max(300, 'errors.tooLong')).nullable().optional(),
    options_en: z.array(z.string().trim().max(300, 'errors.tooLong')).nullable().optional(),
    correctIndex: z.number().int().min(0).max(3).nullable().optional(),
    answer_hy: optText(500),
    answer_en: optText(500),
    hostNote_hy: optText(),
    hostNote_en: optText(),
    imagePath: optText(300),
    audioPath: optText(300),
    audioStartSec: optNumber,
    audioEndSec: optNumber,
    timerStartsAfterAudio: z.boolean().default(false),
    isDemo: z.boolean().default(false),
  })
  .superRefine((q, ctx) => {
    if (q.kind === 'mc') {
      for (const lang of ['hy', 'en'] as const) {
        const opts = q[`options_${lang}`];
        for (let i = 0; i < 4; i++) {
          if (!opts?.[i]) ctx.addIssue({ code: 'custom', message: 'errors.optionRequired', path: [`options_${lang}`, i] });
        }
        if (opts && opts.length > 4) ctx.addIssue({ code: 'custom', message: 'errors.fourOptions', path: [`options_${lang}`] });
      }
      if (q.correctIndex === null || q.correctIndex === undefined) {
        ctx.addIssue({ code: 'custom', message: 'errors.correctRequired', path: ['correctIndex'] });
      }
    } else {
      if (!q.answer_hy) ctx.addIssue({ code: 'custom', message: 'errors.required', path: ['answer_hy'] });
      if (!q.answer_en) ctx.addIssue({ code: 'custom', message: 'errors.required', path: ['answer_en'] });
      if (q.rounds.includes('r1') || q.rounds.includes('tiebreak')) {
        ctx.addIssue({ code: 'custom', message: 'errors.mcOnlyRounds', path: ['rounds'] });
      }
    }
    if ((q.rounds.includes('r2') || q.rounds.includes('r3')) && !q.topicId) {
      ctx.addIssue({ code: 'custom', message: 'errors.topicRequired', path: ['topicId'] });
    }
    if (q.audioStartSec !== null && q.audioEndSec !== null && q.audioEndSec <= q.audioStartSec) {
      ctx.addIssue({ code: 'custom', message: 'errors.audioRange', path: ['audioEndSec'] });
    }
  })
  .transform((q) => ({
    ...q,
    points: q.points as 1 | 2 | 3,
    options_hy: q.kind === 'mc' ? (q.options_hy ?? []).slice(0, 4) : null,
    options_en: q.kind === 'mc' ? (q.options_en ?? []).slice(0, 4) : null,
    correctIndex: q.kind === 'mc' ? (q.correctIndex ?? 0) : null,
  }));
export type QuestionInput = z.output<typeof questionInputSchema>;

export const decipherWordInputSchema = z
  .object({
    word_hy: reqText(40),
    word_en: reqText(40),
    hint_hy: optText(200),
    hint_en: optText(200),
    isDemo: z.boolean().default(false),
  })
  .superRefine((w, ctx) => {
    for (const lang of ['hy', 'en'] as const) {
      const check = validateWord(w[`word_${lang}`], lang);
      if (!check.ok) {
        ctx.addIssue({
          code: 'custom',
          message: 'errors.invalidLetters',
          path: [`word_${lang}`],
          params: { letters: check.invalid.join(' ') },
        });
      }
    }
  })
  .transform((w) => ({
    ...w,
    word_hy: validateWord(w.word_hy, 'hy').normalized,
    word_en: validateWord(w.word_en, 'en').normalized,
  }));
export type DecipherWordInput = z.output<typeof decipherWordInputSchema>;

// ---------------------------------------------------------------------------
// Settings
// ---------------------------------------------------------------------------

const int = (min: number, max: number) =>
  z.coerce.number().int('errors.invalidNumber').min(min, 'errors.outOfRange').max(max, 'errors.outOfRange');

export const settingsSchema = z
  .object({
    maxPlayers: int(2, 40),
    r1QuestionCount: int(1, 100),
    r1TimerSec: int(3, 300),
    r1AutoCloseWhenAllAnswered: z.boolean(),
    r1Advance: int(1, 39),
    decipherTimeLimitSec: int(10, 900),
    r2TopicsPerCircle: int(1, 20),
    r2Circles: int(1, 4),
    r2TurnSec: int(5, 600),
    r2ShowQuestionOnDashboard: z.boolean(),
    r2Advance: int(2, 4),
    r3TurnsPerPlayer: int(1, 20),
    r3GridSize: int(3, 8),
    r3QuestionTimerSec: int(0, 300),
    r3LineLength: int(2, 8),
    r3LineBonus: int(0, 50),
    tiebreakTimerSec: int(3, 120),
    carryScoresBetweenRounds: z.boolean(),
    appTitle_hy: reqText(60),
    appTitle_en: reqText(60),
    wifiHint_hy: z.string().trim().max(120, 'errors.tooLong'),
    wifiHint_en: z.string().trim().max(120, 'errors.tooLong'),
  })
  .superRefine((s, ctx) => {
    if (s.r1Advance >= s.maxPlayers) ctx.addIssue({ code: 'custom', message: 'errors.advanceTooHigh', path: ['r1Advance'] });
    if (s.r2Advance >= s.r1Advance) ctx.addIssue({ code: 'custom', message: 'errors.advanceTooHigh', path: ['r2Advance'] });
    if (s.r2Advance > PLAYER_COLORS.length) ctx.addIssue({ code: 'custom', message: 'errors.outOfRange', path: ['r2Advance'] });
    if (s.r2TopicsPerCircle < s.r1Advance) {
      ctx.addIssue({ code: 'custom', message: 'errors.topicsPerCircleTooLow', path: ['r2TopicsPerCircle'] });
    }
    if (s.r3LineLength > s.r3GridSize) ctx.addIssue({ code: 'custom', message: 'errors.lineTooLong', path: ['r3LineLength'] });
  });

// ---------------------------------------------------------------------------
// Players
// ---------------------------------------------------------------------------

const NAME_RE = /^[\p{Script=Armenian}\p{Script=Latin}0-9 _.'-]+$/u;

export const playerNameSchema = z
  .string({ error: 'errors.nameRequired' })
  .transform((s) => s.normalize('NFC').replace(/\s+/g, ' ').trim())
  .pipe(
    z
      .string()
      .min(1, 'errors.nameRequired')
      .refine((s) => [...s].length <= NAME_MAX_LENGTH, 'errors.nameTooLong')
      .refine((s) => NAME_RE.test(s), 'errors.nameChars'),
  );

export const joinSchema = z.object({
  name: playerNameSchema,
  avatar: z.enum(AVATARS, { error: 'errors.invalidAvatar' }),
});
export type JoinPayload = z.input<typeof joinSchema>;

export const playerIntentSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('r1Answer'), questionId: idSchema, choice: z.number().int().min(0).max(3) }),
  z.object({ type: z.literal('tbAnswer'), questionId: idSchema, choice: z.number().int().min(0).max(3) }),
  z.object({ type: z.literal('decipherGuess'), guess: z.string().max(60) }),
  z.object({ type: z.literal('pickTopic'), topicId: idSchema }),
  z.object({ type: z.literal('pickCell'), cell: z.number().int().min(0).max(99) }),
]);
export type PlayerIntent = z.infer<typeof playerIntentSchema>;

// ---------------------------------------------------------------------------
// Admin live actions
// ---------------------------------------------------------------------------

export const adminActionSchema = z.discriminatedUnion('type', [
  /** The contextual primary button. `phase` guards against double taps. */
  z.object({ type: z.literal('next'), phase: z.string() }),
  z.object({ type: z.literal('timer'), op: z.enum(['pause', 'resume', 'add', 'start']), ms: z.number().int().min(1000).max(600000).optional() }),
  z.object({ type: z.literal('skipQuestion') }),
  z.object({ type: z.literal('endRoundEarly') }),
  z.object({ type: z.literal('abort') }),
  z.object({
    type: z.literal('display'),
    patch: z
      .object({
        language: langSchema,
        showQr: z.boolean(),
        holding: z.boolean(),
        leaderboard: z.boolean(),
        advertisedHost: z.string().max(64).nullable(),
      })
      .partial(),
  }),
  z.object({
    type: z.literal('volume'),
    patch: z
      .object({
        master: z.number().min(0).max(1),
        music: z.number().min(0).max(1),
        sfx: z.number().min(0).max(1),
        muted: z.boolean(),
      })
      .partial(),
  }),
  z.object({ type: z.literal('audio'), op: z.enum(['play', 'pause', 'restart']) }),
  z.object({ type: z.literal('regrade'), questionId: idSchema, correctIndex: z.number().int().min(0).max(3) }),
  z.object({ type: z.literal('scoreAdjust'), playerId: idSchema, round: scoreRoundSchema, delta: z.number().int().min(-100).max(100) }),
  z.object({ type: z.literal('scoreSet'), playerId: idSchema, round: scoreRoundSchema, value: z.number().int().min(-1000).max(1000) }),
  z.object({ type: z.literal('kick'), playerId: idSchema }),
  z.object({ type: z.literal('rename'), playerId: idSchema, name: playerNameSchema }),
  z.object({ type: z.literal('setAdvance'), playerId: idSchema, advance: z.boolean() }),
  z.object({ type: z.literal('clearOverride') }),
  z.object({ type: z.literal('undo') }),
  z.object({ type: z.literal('r2Mark'), result: z.enum(['correct', 'wrong', 'pass']) }),
  z.object({ type: z.literal('r2Judge'), correct: z.boolean() }),
  z.object({ type: z.literal('pickTopic'), topicId: idSchema }),
  z.object({ type: z.literal('pickCell'), cell: z.number().int().min(0).max(99) }),
  z.object({ type: z.literal('r3Mark'), correct: z.boolean() }),
  z.object({ type: z.literal('endGameDecided') }),
  z.object({ type: z.literal('tieDecide'), winners: z.array(idSchema).min(1) }),
  z.object({ type: z.literal('skipDecipher') }),
]);
export type AdminAction = z.infer<typeof adminActionSchema>;

// ---------------------------------------------------------------------------
// Game setup (new-game wizard)
// ---------------------------------------------------------------------------

export const gameSetupSchema = z.object({
  settings: settingsSchema,
  r1QuestionIds: z.array(idSchema).min(1, 'errors.r1QuestionsRequired'),
  decipherWordId: idSchema.nullable(),
  r2Circles: z.array(z.array(idSchema)),
  r3: z.object({
    rows: z.array(idSchema),
    cells: z.array(z.object({ points: z.number().int().min(1).max(3), questionId: idSchema.nullable() })),
  }),
});
export type GameSetup = z.infer<typeof gameSetupSchema>;

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

export interface FieldError extends I18nMessage {
  path: string;
}

/** Turn a zod error into i18n field errors. */
export function toFieldErrors(error: z.ZodError): FieldError[] {
  return error.issues.map((issue) => {
    const msg = issue.message.startsWith('errors.') ? issue.message : 'errors.invalid';
    const params = 'params' in issue && issue.params ? (issue.params as Record<string, string | number>) : undefined;
    return { path: issue.path.join('.'), key: msg, ...(params ? { params } : {}) };
  });
}

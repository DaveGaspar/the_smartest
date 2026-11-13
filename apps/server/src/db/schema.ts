import { index, integer, primaryKey, real, sqliteTable, text } from 'drizzle-orm/sqlite-core';

// Column names match the API field names (name_hy, text_en, …) so rows map 1:1.

export const topics = sqliteTable('topics', {
  id: text('id').primaryKey(),
  name_hy: text('name_hy').notNull(),
  name_en: text('name_en').notNull(),
  emoji: text('emoji'),
  isDemo: integer('is_demo', { mode: 'boolean' }).notNull().default(false),
  createdAt: integer('created_at').notNull(),
});

export const questions = sqliteTable(
  'questions',
  {
    id: text('id').primaryKey(),
    kind: text('kind', { enum: ['mc', 'open'] }).notNull(),
    /** JSON array of round tags. */
    rounds: text('rounds', { mode: 'json' }).$type<string[]>().notNull(),
    topicId: text('topic_id').references(() => topics.id, { onDelete: 'set null' }),
    points: integer('points').notNull().default(1),
    text_hy: text('text_hy').notNull(),
    text_en: text('text_en').notNull(),
    options_hy: text('options_hy', { mode: 'json' }).$type<string[] | null>(),
    options_en: text('options_en', { mode: 'json' }).$type<string[] | null>(),
    correctIndex: integer('correct_index'),
    answer_hy: text('answer_hy'),
    answer_en: text('answer_en'),
    hostNote_hy: text('host_note_hy'),
    hostNote_en: text('host_note_en'),
    imagePath: text('image_path'),
    audioPath: text('audio_path'),
    audioStartSec: real('audio_start_sec'),
    audioEndSec: real('audio_end_sec'),
    timerStartsAfterAudio: integer('timer_starts_after_audio', { mode: 'boolean' }).notNull().default(false),
    timesUsed: integer('times_used').notNull().default(0),
    lastUsedAt: integer('last_used_at'),
    isDemo: integer('is_demo', { mode: 'boolean' }).notNull().default(false),
    createdAt: integer('created_at').notNull(),
    updatedAt: integer('updated_at').notNull(),
  },
  (t) => [index('questions_topic_idx').on(t.topicId)],
);

export const decipherWords = sqliteTable('decipher_words', {
  id: text('id').primaryKey(),
  word_hy: text('word_hy').notNull(),
  word_en: text('word_en').notNull(),
  hint_hy: text('hint_hy'),
  hint_en: text('hint_en'),
  timesUsed: integer('times_used').notNull().default(0),
  isDemo: integer('is_demo', { mode: 'boolean' }).notNull().default(false),
  createdAt: integer('created_at').notNull(),
});

export const games = sqliteTable('games', {
  id: text('id').primaryKey(),
  status: text('status', { enum: ['active', 'finished', 'aborted'] }).notNull(),
  title: text('title').notNull(),
  createdAt: integer('created_at').notNull(),
  endedAt: integer('ended_at'),
  version: integer('version').notNull(),
  /** GameState without `content` (written on every transition). */
  state: text('state_json', { mode: 'json' }).notNull(),
  /** Frozen GameContent (written when it changes). */
  content: text('content_json', { mode: 'json' }).notNull(),
  contentRev: integer('content_rev').notNull(),
  /** Final standings with names and scores, for the history page. */
  standings: text('standings_json', { mode: 'json' }),
});

export const gamePlayers = sqliteTable(
  'game_players',
  {
    gameId: text('game_id')
      .notNull()
      .references(() => games.id, { onDelete: 'cascade' }),
    playerId: text('player_id').notNull(),
    tokenHash: text('token_hash').notNull(),
    name: text('name').notNull(),
    joinedAt: integer('joined_at').notNull(),
  },
  (t) => [primaryKey({ columns: [t.gameId, t.playerId] }), index('game_players_token_idx').on(t.tokenHash)],
);

export const gameEvents = sqliteTable(
  'game_events',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    gameId: text('game_id')
      .notNull()
      .references(() => games.id, { onDelete: 'cascade' }),
    at: integer('at').notNull(),
    version: integer('version').notNull(),
    type: text('type').notNull(),
    payload: text('payload_json', { mode: 'json' }),
  },
  (t) => [index('game_events_game_idx').on(t.gameId)],
);

export const settings = sqliteTable('settings', {
  key: text('key').primaryKey(),
  value: text('value_json', { mode: 'json' }).notNull(),
});

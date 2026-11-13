// Data access for the content bank, settings and media references.

import { randomUUID } from 'node:crypto';
import {
  DEFAULT_SETTINGS,
  type DecipherWord,
  type DecipherWordInput,
  type GameSettings,
  type Points,
  type Question,
  type QuestionInput,
  type RoundTag,
  type Topic,
  type TopicInput,
  settingsSchema,
} from '@smartest/shared';
import { eq, inArray, sql } from 'drizzle-orm';
import type { DB } from './index';
import { decipherWords, questions, settings, topics } from './schema';

type QuestionRow = typeof questions.$inferSelect;

export function toQuestion(row: QuestionRow): Question {
  return {
    ...row,
    rounds: row.rounds as RoundTag[],
    points: row.points as Points,
    options_hy: row.options_hy ?? null,
    options_en: row.options_en ?? null,
  };
}

export class Repo {
  constructor(readonly db: DB) {}

  // --- topics --------------------------------------------------------------------

  listTopics(): Topic[] {
    return this.db.select().from(topics).orderBy(topics.name_hy).all();
  }

  getTopic(id: string): Topic | undefined {
    return this.db.select().from(topics).where(eq(topics.id, id)).get();
  }

  createTopic(input: TopicInput, now = Date.now()): Topic {
    const row: Topic = { id: randomUUID(), ...input, createdAt: now };
    this.db.insert(topics).values(row).run();
    return row;
  }

  updateTopic(id: string, input: TopicInput): Topic | undefined {
    this.db.update(topics).set(input).where(eq(topics.id, id)).run();
    return this.getTopic(id);
  }

  deleteTopic(id: string): void {
    this.db.delete(topics).where(eq(topics.id, id)).run();
  }

  /** Find a topic by its Armenian name (case-insensitive), creating it if missing. */
  ensureTopic(name_hy: string, name_en: string, isDemo = false): Topic {
    const existing = this.listTopics().find((t) => t.name_hy.toLocaleLowerCase() === name_hy.toLocaleLowerCase());
    return existing ?? this.createTopic({ name_hy, name_en: name_en || name_hy, emoji: null, isDemo });
  }

  // --- questions -------------------------------------------------------------------

  listQuestions(): Question[] {
    return this.db.select().from(questions).orderBy(questions.createdAt).all().map(toQuestion);
  }

  getQuestion(id: string): Question | undefined {
    const row = this.db.select().from(questions).where(eq(questions.id, id)).get();
    return row ? toQuestion(row) : undefined;
  }

  getQuestions(ids: string[]): Question[] {
    if (ids.length === 0) return [];
    return this.db.select().from(questions).where(inArray(questions.id, ids)).all().map(toQuestion);
  }

  createQuestion(input: QuestionInput, now = Date.now()): Question {
    const row = {
      id: randomUUID(),
      ...input,
      timesUsed: 0,
      lastUsedAt: null,
      createdAt: now,
      updatedAt: now,
    };
    this.db.insert(questions).values(row).run();
    return this.getQuestion(row.id)!;
  }

  updateQuestion(id: string, input: QuestionInput, now = Date.now()): Question | undefined {
    this.db
      .update(questions)
      .set({ ...input, updatedAt: now })
      .where(eq(questions.id, id))
      .run();
    return this.getQuestion(id);
  }

  setCorrectIndex(id: string, correctIndex: number, now = Date.now()): void {
    this.db.update(questions).set({ correctIndex, updatedAt: now }).where(eq(questions.id, id)).run();
  }

  deleteQuestions(ids: string[]): number {
    if (ids.length === 0) return 0;
    return this.db.delete(questions).where(inArray(questions.id, ids)).run().changes;
  }

  markQuestionsUsed(ids: string[], now = Date.now()): void {
    if (ids.length === 0) return;
    this.db
      .update(questions)
      .set({ timesUsed: sql`${questions.timesUsed} + 1`, lastUsedAt: now })
      .where(inArray(questions.id, ids))
      .run();
  }

  resetUsage(): void {
    this.db.update(questions).set({ timesUsed: 0, lastUsedAt: null }).run();
    this.db.update(decipherWords).set({ timesUsed: 0 }).run();
  }

  /** Delete all demo questions, topics and decipher words. */
  deleteDemo(): { questions: number; topics: number; words: number } {
    return this.db.transaction((tx) => {
      const q = tx.delete(questions).where(eq(questions.isDemo, true)).run().changes;
      const w = tx.delete(decipherWords).where(eq(decipherWords.isDemo, true)).run().changes;
      // Only remove demo topics that no remaining question uses.
      const used = new Set(
        tx
          .select({ t: questions.topicId })
          .from(questions)
          .all()
          .map((r) => r.t),
      );
      const demoTopics = tx.select().from(topics).where(eq(topics.isDemo, true)).all();
      const removable = demoTopics.filter((t) => !used.has(t.id)).map((t) => t.id);
      const t = removable.length ? tx.delete(topics).where(inArray(topics.id, removable)).run().changes : 0;
      return { questions: q, topics: t, words: w };
    });
  }

  /** Media files referenced by any question. */
  referencedMedia(): Set<string> {
    const refs = new Set<string>();
    for (const r of this.db.select({ i: questions.imagePath, a: questions.audioPath }).from(questions).all()) {
      if (r.i) refs.add(r.i);
      if (r.a) refs.add(r.a);
    }
    return refs;
  }

  // --- decipher words ------------------------------------------------------------------

  listWords(): DecipherWord[] {
    return this.db.select().from(decipherWords).orderBy(decipherWords.createdAt).all();
  }

  getWord(id: string): DecipherWord | undefined {
    return this.db.select().from(decipherWords).where(eq(decipherWords.id, id)).get();
  }

  createWord(input: DecipherWordInput, now = Date.now()): DecipherWord {
    const row: DecipherWord = { id: randomUUID(), ...input, timesUsed: 0, createdAt: now };
    this.db.insert(decipherWords).values(row).run();
    return row;
  }

  updateWord(id: string, input: DecipherWordInput): DecipherWord | undefined {
    this.db.update(decipherWords).set(input).where(eq(decipherWords.id, id)).run();
    return this.getWord(id);
  }

  deleteWord(id: string): void {
    this.db.delete(decipherWords).where(eq(decipherWords.id, id)).run();
  }

  markWordUsed(id: string): void {
    this.db
      .update(decipherWords)
      .set({ timesUsed: sql`${decipherWords.timesUsed} + 1` })
      .where(eq(decipherWords.id, id))
      .run();
  }

  // --- settings ------------------------------------------------------------------------

  getSetting<T>(key: string): T | undefined {
    const row = this.db.select().from(settings).where(eq(settings.key, key)).get();
    return row ? (row.value as T) : undefined;
  }

  setSetting(key: string, value: unknown): void {
    this.db
      .insert(settings)
      .values({ key, value })
      .onConflictDoUpdate({ target: settings.key, set: { value } })
      .run();
  }

  deleteSetting(key: string): void {
    this.db.delete(settings).where(eq(settings.key, key)).run();
  }

  /** Saved game settings merged over the defaults (invalid saved values fall back). */
  getGameSettings(): GameSettings {
    const saved = this.getSetting<Partial<GameSettings>>('game') ?? {};
    const merged = { ...DEFAULT_SETTINGS, ...saved };
    const parsed = settingsSchema.safeParse(merged);
    return parsed.success ? parsed.data : DEFAULT_SETTINGS;
  }
}

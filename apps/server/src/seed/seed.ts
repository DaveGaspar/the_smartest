import { decipherWordInputSchema, questionInputSchema } from '@smartest/shared';
import type { Repo } from '../db/repo';
import { DEMO_R1, DEMO_R2, DEMO_R3, DEMO_TIEBREAK, DEMO_TOPICS, DEMO_WORDS, type TopicKey } from './demoData';

export interface SeedResult {
  skipped: boolean;
  topics: number;
  questions: number;
  words: number;
}

/** Add the demo content (flagged isDemo). Does nothing if demo questions already exist. */
export function seedDemo(repo: Repo): SeedResult {
  if (repo.listQuestions().some((q) => q.isDemo)) return { skipped: true, topics: 0, questions: 0, words: 0 };

  return repo.db.transaction(() => {
    const topicIds = {} as Record<TopicKey, string>;
    for (const [key, t] of Object.entries(DEMO_TOPICS) as [TopicKey, (typeof DEMO_TOPICS)[TopicKey]][]) {
      topicIds[key] = repo.ensureTopic(t.name_hy, t.name_en, true).id;
      const topic = repo.getTopic(topicIds[key])!;
      if (!topic.emoji) repo.updateTopic(topic.id, { name_hy: topic.name_hy, name_en: topic.name_en, emoji: t.emoji, isDemo: topic.isDemo });
    }

    let questions = 0;
    const add = (raw: unknown) => {
      repo.createQuestion(questionInputSchema.parse(raw));
      questions++;
    };
    for (const [topic, text_hy, text_en, options_hy, options_en, correctIndex] of DEMO_R1) {
      add({ kind: 'mc', rounds: ['r1'], topicId: topicIds[topic], text_hy, text_en, options_hy, options_en, correctIndex, isDemo: true });
    }
    for (const [topic, text_hy, text_en, options_hy, options_en, correctIndex] of DEMO_TIEBREAK) {
      add({ kind: 'mc', rounds: ['tiebreak'], topicId: topicIds[topic], text_hy, text_en, options_hy, options_en, correctIndex, isDemo: true });
    }
    for (const [topic, text_hy, text_en, answer_hy, answer_en] of DEMO_R2) {
      add({ kind: 'open', rounds: ['r2'], topicId: topicIds[topic], text_hy, text_en, answer_hy, answer_en, isDemo: true });
    }
    for (const [topic, points, text_hy, text_en, answer_hy, answer_en] of DEMO_R3) {
      add({ kind: 'open', rounds: ['r3'], topicId: topicIds[topic], points, text_hy, text_en, answer_hy, answer_en, isDemo: true });
    }

    let words = 0;
    for (const [word_hy, word_en, hint_hy, hint_en] of DEMO_WORDS) {
      repo.createWord(decipherWordInputSchema.parse({ word_hy, word_en, hint_hy, hint_en, isDemo: true }));
      words++;
    }
    return { skipped: false, topics: Object.keys(topicIds).length, questions, words };
  });
}

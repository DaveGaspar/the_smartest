// Building a game from the question bank: draws (least-used first), the R3 grid and spares,
// and the frozen content snapshot handed to the engine.

import { randomUUID } from 'node:crypto';
import {
  type GameQuestion,
  type GameSetup,
  type GameSettings,
  type GameTopic,
  type Lang,
  type Points,
  type PreparedGame,
  type Question,
  R3_ROW_POINTS,
  type RoundTag,
  shuffle,
} from '@smartest/shared';
import type { Repo } from '../db/repo';
import { HttpError } from '../http/errors';

const SPARES_PER_SLOT = 4;

/** Least used first, then least recently used, random within ties. */
export function byUsage(questions: Question[], random = Math.random): Question[] {
  return shuffle(questions, random).sort(
    (a, b) => a.timesUsed - b.timesUsed || (a.lastUsedAt ?? 0) - (b.lastUsedAt ?? 0),
  );
}

function eligible(q: Question, round: RoundTag): boolean {
  if (!q.rounds.includes(round)) return false;
  if ((round === 'r1' || round === 'tiebreak') && q.kind !== 'mc') return false;
  return true;
}

export function drawR1(repo: Repo, count: number, exclude: string[] = []): Question[] {
  const skip = new Set(exclude);
  return byUsage(repo.listQuestions().filter((q) => eligible(q, 'r1') && !skip.has(q.id))).slice(0, count);
}

/** R2 availability per topic (questions not reserved elsewhere). */
export function r2TopicStats(repo: Repo): { topicId: string; total: number; unused: number }[] {
  const stats = new Map<string, { total: number; unused: number }>();
  for (const q of repo.listQuestions()) {
    if (!q.topicId || !eligible(q, 'r2')) continue;
    const s = stats.get(q.topicId) ?? { total: 0, unused: 0 };
    s.total++;
    if (q.timesUsed === 0) s.unused++;
    stats.set(q.topicId, s);
  }
  return repo.listTopics().map((t) => ({ topicId: t.id, ...(stats.get(t.id) ?? { total: 0, unused: 0 }) }));
}

export interface GridCell {
  points: Points;
  questionId: string | null;
}

/** Points layout for a row: 2 × 1, 2 × 2, 2 × 3 (decided), shuffled, cycled for other sizes. */
export function rowPoints(size: number, shuffled: boolean, random = Math.random): Points[] {
  const pts = Array.from({ length: size }, (_, i) => R3_ROW_POINTS[i % R3_ROW_POINTS.length]!);
  return shuffled ? shuffle(pts, random) : pts;
}

/**
 * Fill the grid: each row is a topic; cells get least-used R3 questions with matching points.
 * `layout` keeps the admin's points arrangement and chosen questions where given.
 */
export function buildGrid(
  repo: Repo,
  rows: string[],
  size: number,
  layout?: GridCell[],
  exclude: string[] = [],
): {
  cells: GridCell[];
  shortages: { topicId: string; points: number; missing: number }[];
  /** Topic + points pairs with no spare question left to replace a wrongly answered cell. */
  lowSpares: { topicId: string; points: number; count: number }[];
} {
  const taken = new Set(exclude);
  for (const c of layout ?? []) if (c.questionId) taken.add(c.questionId);
  const pool = byUsage(repo.listQuestions().filter((q) => eligible(q, 'r3') && q.topicId));
  const cells: GridCell[] = [];
  const missing = new Map<string, number>();
  rows.forEach((topicId, r) => {
    const pts = layout ? null : rowPoints(size, true);
    for (let c = 0; c < size; c++) {
      const given = layout?.[r * size + c];
      const points = (given?.points ?? pts![c]) as Points;
      let questionId = given?.questionId ?? null;
      if (!questionId) {
        const q = pool.find((x) => x.topicId === topicId && x.points === points && !taken.has(x.id));
        questionId = q?.id ?? null;
        if (!q) missing.set(`${topicId}:${points}`, (missing.get(`${topicId}:${points}`) ?? 0) + 1);
      }
      if (questionId) taken.add(questionId);
      cells.push({ points, questionId });
    }
  });
  const lowSpares = [...new Set(rows)].flatMap((topicId) =>
    ([1, 2, 3] as const).flatMap((points) => {
      const count = pool.filter((q) => q.topicId === topicId && q.points === points && !taken.has(q.id)).length;
      return count === 0 ? [{ topicId, points, count }] : [];
    }),
  );
  return {
    cells,
    shortages: [...missing].map(([k, n]) => {
      const [topicId, points] = k.split(':');
      return { topicId: topicId!, points: Number(points), missing: n };
    }),
    lowSpares,
  };
}

/** Turn a wizard setup into a frozen PreparedGame. */
export function prepareGame(repo: Repo, setup: GameSetup, language: Lang): PreparedGame {
  const settings: GameSettings = setup.settings;
  const all = new Map(repo.listQuestions().map((q) => [q.id, q]));
  const used = new Set<string>();
  const content: Record<string, GameQuestion> = {};
  const freeze = (id: string) => {
    const q = all.get(id);
    if (!q) throw new HttpError(400, 'errors.questionMissing');
    used.add(id);
    content[id] = {
      id: q.id,
      kind: q.kind,
      topicId: q.topicId,
      points: q.points,
      text_hy: q.text_hy,
      text_en: q.text_en,
      options_hy: q.options_hy,
      options_en: q.options_en,
      correctIndex: q.correctIndex,
      answer_hy: q.answer_hy,
      answer_en: q.answer_en,
      hostNote_hy: q.hostNote_hy,
      hostNote_en: q.hostNote_en,
      imagePath: q.imagePath,
      audioPath: q.audioPath,
      audioStartSec: q.audioStartSec,
      audioEndSec: q.audioEndSec,
      timerStartsAfterAudio: q.timerStartsAfterAudio,
    };
    return id;
  };

  // Round 1
  for (const id of setup.r1QuestionIds) {
    const q = all.get(id);
    if (!q || q.kind !== 'mc') throw new HttpError(400, 'errors.r1MustBeMc');
  }
  const r1QuestionIds = [...new Set(setup.r1QuestionIds)].map(freeze);

  // Round 3 grid (validated), then spares per topic + points.
  const size = settings.r3GridSize;
  const rows = setup.r3.rows;
  if (rows.length > 0 && (rows.length !== size || setup.r3.cells.length !== size * size)) {
    throw new HttpError(400, 'errors.gridIncomplete');
  }
  const cells = setup.r3.cells.map((c) => ({
    points: c.points as Points,
    questionId: c.questionId && !used.has(c.questionId) ? freeze(c.questionId) : null,
  }));
  const spares: Record<string, string[]> = {};
  const r3Pool = byUsage([...all.values()].filter((q) => eligible(q, 'r3') && q.topicId && !used.has(q.id)));
  for (const topicId of new Set(rows)) {
    for (const points of [1, 2, 3] as Points[]) {
      const key = `${topicId}:${points}`;
      spares[key] = r3Pool
        .filter((q) => q.topicId === topicId && q.points === points && !used.has(q.id))
        .slice(0, SPARES_PER_SLOT)
        .map((q) => freeze(q.id));
    }
  }

  // Round 2 pools: every remaining R2 question of each chosen topic, least used first.
  const r2Circles = setup.r2Circles.map((c) => [...c]);
  const r2Pools: Record<string, string[]> = {};
  const r2Pool = byUsage([...all.values()].filter((q) => eligible(q, 'r2')));
  for (const topicId of new Set(r2Circles.flat())) {
    r2Pools[topicId] = r2Pool.filter((q) => q.topicId === topicId && !used.has(q.id)).map((q) => freeze(q.id));
  }

  // Tie-break pool: everything tagged for tie-breaks that is still free.
  const tiebreakPool = byUsage([...all.values()].filter((q) => eligible(q, 'tiebreak') && !used.has(q.id))).map((q) => freeze(q.id));

  // Decipher word
  let decipherWord: PreparedGame['decipherWord'] = null;
  if (setup.decipherWordId) {
    const w = repo.getWord(setup.decipherWordId);
    if (!w) throw new HttpError(400, 'errors.notFound');
    decipherWord = { id: w.id, word_hy: w.word_hy, word_en: w.word_en, hint_hy: w.hint_hy, hint_en: w.hint_en };
  }

  // Topics referenced anywhere
  const topics: Record<string, GameTopic> = {};
  const topicIds = new Set([...rows, ...r2Circles.flat(), ...Object.values(content).map((q) => q.topicId).filter(Boolean)] as string[]);
  for (const t of repo.listTopics()) {
    if (topicIds.has(t.id)) topics[t.id] = { id: t.id, name_hy: t.name_hy, name_en: t.name_en, emoji: t.emoji };
  }

  return {
    id: randomUUID(),
    settings,
    language,
    content: { questions: content, topics },
    r1QuestionIds,
    tiebreakPool,
    decipherWord,
    r2Circles,
    r2Pools,
    r3: { rows, cells, spares },
  };
}

/** Topics ordered by how many questions they have for a round (most first). */
export function topicsByAvailability(repo: Repo, round: 'r2' | 'r3'): string[] {
  const counts = new Map<string, number>();
  for (const q of repo.listQuestions()) {
    if (q.topicId && eligible(q, round)) counts.set(q.topicId, (counts.get(q.topicId) ?? 0) + 1);
  }
  return [...counts].sort((a, b) => b[1] - a[1]).map(([id]) => id);
}

/** A complete setup from defaults: used by "quick game" and as the wizard's starting point. */
export function autoSetup(repo: Repo, settings: GameSettings): GameSetup {
  const r1QuestionIds = drawR1(repo, settings.r1QuestionCount).map((q) => q.id);
  const size = settings.r3GridSize;
  const r3Topics = topicsByAvailability(repo, 'r3');
  const rows = r3Topics.length ? Array.from({ length: size }, (_, i) => r3Topics[i % r3Topics.length]!) : [];
  const grid = rows.length ? buildGrid(repo, rows, size, undefined, r1QuestionIds) : { cells: [] };
  // Best-stocked topics first, so the first circles get the topics with the most questions.
  const r2Topics = topicsByAvailability(repo, 'r2').slice(0, settings.r2TopicsPerCircle * settings.r2Circles);
  const r2Circles = Array.from({ length: settings.r2Circles }, (_, c) =>
    r2Topics.slice(c * settings.r2TopicsPerCircle, (c + 1) * settings.r2TopicsPerCircle),
  ).filter((c) => c.length > 0);
  return {
    settings,
    r1QuestionIds,
    decipherWordId: pickWord(repo),
    r2Circles,
    r3: { rows, cells: grid.cells },
  };
}

/** A random least-used decipher word. */
export function pickWord(repo: Repo): string | null {
  const words = repo.listWords();
  if (!words.length) return null;
  const min = Math.min(...words.map((w) => w.timesUsed));
  const fresh = words.filter((w) => w.timesUsed === min);
  return fresh[Math.floor(Math.random() * fresh.length)]!.id;
}

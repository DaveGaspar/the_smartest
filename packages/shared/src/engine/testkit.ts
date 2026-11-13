// Test helpers: build a prepared game with synthetic bilingual content.

import { DEFAULT_SETTINGS, R3_ROW_POINTS } from '../constants';
import type { GameQuestion, GameSettings, GameState, Points } from '../types';
import type { Ctx } from './core';
import { seededRandom } from './core';
import { type EngineAction, type PreparedGame, createGame, reduce } from './game';

export function mcQuestion(id: string, correctIndex = 0, extra: Partial<GameQuestion> = {}): GameQuestion {
  return {
    id,
    kind: 'mc',
    topicId: null,
    points: 1,
    text_hy: `Հարց ${id}`,
    text_en: `Question ${id}`,
    options_hy: ['Ա', 'Բ', 'Գ', 'Դ'],
    options_en: ['A', 'B', 'C', 'D'],
    correctIndex,
    answer_hy: null,
    answer_en: null,
    hostNote_hy: `Նշում ${id}`,
    hostNote_en: `Note ${id}`,
    imagePath: null,
    audioPath: null,
    audioStartSec: null,
    audioEndSec: null,
    timerStartsAfterAudio: false,
    ...extra,
  };
}

export function openQuestion(id: string, topicId: string, points: Points = 1): GameQuestion {
  return {
    ...mcQuestion(id),
    kind: 'open',
    topicId,
    points,
    options_hy: null,
    options_en: null,
    correctIndex: null,
    answer_hy: `ՊԱՏԱՍԽԱՆ-${id}`,
    answer_en: `ANSWER-${id}`,
  };
}

export interface KitOptions {
  r1Count?: number;
  tiebreakCount?: number;
  settings?: Partial<GameSettings>;
  r2Topics?: number;
  r2PerTopic?: number;
}

/** A complete prepared game: R1 questions (correct = A), tie-breakers, decipher word, R2 pools, 6×6 grid. */
export function prepareTestGame(opts: KitOptions = {}): PreparedGame {
  const settings: GameSettings = { ...DEFAULT_SETTINGS, ...opts.settings };
  const questions: Record<string, GameQuestion> = {};
  const add = (q: GameQuestion) => {
    questions[q.id] = q;
    return q.id;
  };
  const r1 = Array.from({ length: opts.r1Count ?? 4 }, (_, i) => add(mcQuestion(`r1-${i}`, 0)));
  const tb = Array.from({ length: opts.tiebreakCount ?? 8 }, (_, i) => add(mcQuestion(`tb-${i}`, 1)));
  const topics: Record<string, { id: string; name_hy: string; name_en: string; emoji: string | null }> = {};
  const topicIds = Array.from({ length: Math.max(opts.r2Topics ?? settings.r2TopicsPerCircle * settings.r2Circles, settings.r3GridSize) }, (_, i) => {
    const id = `t${i}`;
    topics[id] = { id, name_hy: `Թեմա ${i}`, name_en: `Topic ${i}`, emoji: null };
    return id;
  });
  const pools: Record<string, string[]> = {};
  for (const t of topicIds) {
    pools[t] = Array.from({ length: opts.r2PerTopic ?? 10 }, (_, i) => add(openQuestion(`r2-${t}-${i}`, t)));
  }
  const circles: string[][] = [];
  for (let c = 0; c < settings.r2Circles; c++) circles.push(topicIds.slice(c * settings.r2TopicsPerCircle, (c + 1) * settings.r2TopicsPerCircle));

  const size = settings.r3GridSize;
  const rows = topicIds.slice(0, size);
  const cells: { points: Points; questionId: string | null }[] = [];
  const spares: Record<string, string[]> = {};
  rows.forEach((t, r) => {
    for (let c = 0; c < size; c++) {
      const points = R3_ROW_POINTS[c % R3_ROW_POINTS.length]!;
      cells.push({ points, questionId: add(openQuestion(`r3-${r}-${c}`, t, points)) });
    }
    for (const p of [1, 2, 3] as Points[]) {
      spares[`${t}:${p}`] = Array.from({ length: 2 }, (_, i) => add(openQuestion(`sp-${t}-${p}-${i}`, t, p)));
    }
  });

  return {
    id: 'game-1',
    settings,
    language: 'hy',
    content: { questions, topics },
    r1QuestionIds: r1,
    tiebreakPool: tb,
    decipherWord: { id: 'w1', word_hy: 'ՄԱՅՐ', word_en: 'MOTHER', hint_hy: 'Ծնող', hint_en: 'Parent' },
    r2Circles: circles,
    r2Pools: pools,
    r3: { rows, cells, spares },
  };
}

/** A tiny driver around the reducer with a controllable clock. */
export class Driver {
  state: GameState;
  now = 1_000_000;
  random = seededRandom(42);

  constructor(prep: PreparedGame = prepareTestGame()) {
    this.state = createGame(prep, this.now);
  }

  ctx(): Ctx {
    return { now: this.now, random: this.random };
  }

  do(action: EngineAction) {
    const r = reduce(this.state, action, this.ctx());
    this.state = r.state;
    return r.effects;
  }

  admin(action: AdminActionOf<EngineAction>) {
    return this.do({ type: 'admin', action });
  }

  next() {
    return this.admin({ type: 'next', phase: this.state.phase });
  }

  join(...names: string[]) {
    for (const name of names) this.do({ type: 'join', playerId: name, name, avatar: '🦊' });
  }

  player(playerId: string, intent: Extract<EngineAction, { type: 'player' }>['intent']) {
    return this.do({ type: 'player', playerId, intent });
  }

  expire() {
    const t = this.state.timer;
    if (t) this.do({ type: 'timerExpired', timerId: t.id });
  }

  tick(ms: number) {
    this.now += ms;
  }
}

type AdminActionOf<A> = Extract<A, { type: 'admin' }> extends { action: infer X } ? X : never;

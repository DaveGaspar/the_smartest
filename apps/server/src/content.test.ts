import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';

// Point DATA_DIR at a temp folder before any server module reads it.
process.env.DATA_DIR = mkdtempSync(join(tmpdir(), 'smartest-test-'));

type Repo = import('./db/repo').Repo;
let repo: Repo;
let mods: {
  importQuestions: typeof import('./import/questions').importQuestions;
  parseCsv: typeof import('./import/sheet').parseCsv;
  parseXlsx: typeof import('./import/sheet').parseXlsx;
  templateCsv: typeof import('./import/sheet').templateCsv;
  templateXlsx: typeof import('./import/sheet').templateXlsx;
  exportBackup: typeof import('./import/backup').exportBackup;
  importBackup: typeof import('./import/backup').importBackup;
};

beforeAll(async () => {
  const env = await import('./env');
  env.ensureDataDirs();
  const { openDb } = await import('./db');
  const { Repo } = await import('./db/repo');
  repo = new Repo(openDb(':memory:'));
  mods = {
    ...(await import('./import/questions')),
    ...(await import('./import/sheet')),
    ...(await import('./import/backup')),
  };
});

const mcInput = {
  kind: 'mc' as const,
  rounds: ['r1' as const],
  topicId: null,
  points: 1 as const,
  text_hy: 'Հարց',
  text_en: 'Question',
  options_hy: ['Ա', 'Բ', 'Գ', 'Դ'],
  options_en: ['A', 'B', 'C', 'D'],
  correctIndex: 1,
  answer_hy: null,
  answer_en: null,
  hostNote_hy: null,
  hostNote_en: null,
  imagePath: null,
  audioPath: null,
  audioStartSec: null,
  audioEndSec: null,
  timerStartsAfterAudio: false,
  isDemo: true,
};

describe('repo', () => {
  it('creates, updates and deletes content', () => {
    const topic = repo.createTopic({ name_hy: 'Պատմություն', name_en: 'History', emoji: null, isDemo: true });
    const q = repo.createQuestion({ ...mcInput, topicId: topic.id });
    expect(q.options_hy).toEqual(['Ա', 'Բ', 'Գ', 'Դ']);
    expect(q.rounds).toEqual(['r1']);
    repo.markQuestionsUsed([q.id]);
    expect(repo.getQuestion(q.id)!.timesUsed).toBe(1);
    repo.resetUsage();
    expect(repo.getQuestion(q.id)!.timesUsed).toBe(0);
    const w = repo.createWord({ word_hy: 'ՄԱՅՐ', word_en: 'MOTHER', hint_hy: null, hint_en: null, isDemo: true });
    expect(repo.listWords().map((x) => x.id)).toContain(w.id);
    const removed = repo.deleteDemo();
    expect(removed).toEqual({ questions: 1, topics: 1, words: 1 });
  });

  it('ensureTopic matches by Armenian name', () => {
    const a = repo.ensureTopic('Սպորտ', 'Sport');
    const b = repo.ensureTopic('սպորտ', 'Sports');
    expect(b.id).toBe(a.id);
  });

  it('falls back to default settings', () => {
    expect(repo.getGameSettings().maxPlayers).toBe(12);
    repo.setSetting('game', { ...repo.getGameSettings(), maxPlayers: 8 });
    expect(repo.getGameSettings().maxPlayers).toBe(8);
  });
});

describe('question import', () => {
  it('parses the CSV template and imports both example rows', () => {
    const rows = mods.parseCsv(mods.templateCsv());
    expect(rows).toHaveLength(2);
    const dry = mods.importQuestions(repo, rows, undefined, false);
    expect(dry.rows.map((r) => r.errors)).toEqual([[], []]);
    expect(dry.imported).toBe(0);
    const before = repo.listQuestions().length;
    const done = mods.importQuestions(repo, rows, undefined, true);
    expect(done.imported).toBe(2);
    expect(repo.listQuestions().length).toBe(before + 2);
    expect(repo.listTopics().map((t) => t.name_en)).toEqual(expect.arrayContaining(['Geography', 'Nature']));
  });

  it('parses the XLSX template', async () => {
    const rows = await mods.parseXlsx(await mods.templateXlsx());
    expect(rows).toHaveLength(2);
    expect(rows[0]!.text_en).toBe('What is the capital of Armenia?');
  });

  it('reports per-row errors in a dry run', () => {
    const rows: Record<string, string>[] = [
      { kind: 'mc', rounds: 'r1', text_hy: 'Հարց', text_en: '', option1_hy: 'a', correct: '7' },
      { kind: 'open', rounds: 'r1', text_hy: 'Հարց', text_en: 'Q', answer_hy: 'Ա', answer_en: 'A' },
      { kind: 'open', rounds: 'r2', text_hy: 'Հարց', text_en: 'Q', answer_hy: 'Ա', answer_en: 'A', image_file: 'nope.png', topic_hy: 'Թեմա', topic_en: 'Topic' },
    ];
    const report = mods.importQuestions(repo, rows, undefined, false);
    const paths0 = report.rows[0]!.errors.map((e) => e.path);
    expect(paths0).toEqual(expect.arrayContaining(['text_en', 'correct', 'option2_hy', 'option1_en']));
    expect(report.rows[1]!.errors.map((e) => e.key)).toContain('errors.mcOnlyRounds');
    expect(report.rows[2]!.ok).toBe(true);
    expect(report.rows[2]!.warnings[0]!.key).toBe('admin.import.mediaMissing');
    expect(report.rows.map((r) => r.row)).toEqual([2, 3, 4]);
  });
});

describe('backup', () => {
  it('round-trips content through a zip', () => {
    const count = repo.listQuestions().length;
    const zip = mods.exportBackup(repo);
    repo.deleteQuestions(repo.listQuestions().map((q) => q.id));
    expect(repo.listQuestions()).toHaveLength(0);
    const result = mods.importBackup(repo, zip);
    expect(result.questions).toBe(count);
    expect(repo.listQuestions()).toHaveLength(count);
  });
});

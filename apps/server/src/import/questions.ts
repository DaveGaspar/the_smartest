import AdmZip from 'adm-zip';
import { basename } from 'node:path';
import {
  type FieldError,
  type I18nMessage,
  type QuestionInput,
  questionInputSchema,
  toFieldErrors,
} from '@smartest/shared';
import type { Repo } from '../db/repo';
import { kindOfMime, mediaExists, mimeFromFilename, storeMedia } from '../media';
import type { SheetRow } from './sheet';

export interface ImportRowResult {
  /** Spreadsheet row number (header is row 1). */
  row: number;
  ok: boolean;
  errors: FieldError[];
  warnings: I18nMessage[];
  preview: { kind: string; rounds: string; topic: string; text_hy: string; text_en: string };
}

export interface ImportReport {
  rows: ImportRowResult[];
  valid: number;
  invalid: number;
  imported: number;
}

/** Map schema paths back to spreadsheet column names. */
function columnFor(path: string): string {
  const m = /^options_(hy|en)\.(\d)$/.exec(path);
  if (m) return `option${Number(m[2]) + 1}_${m[1]}`;
  const map: Record<string, string> = {
    correctIndex: 'correct',
    topicId: 'topic_hy',
    hostNote_hy: 'host_note_hy',
    hostNote_en: 'host_note_en',
    audioStartSec: 'audio_start',
    audioEndSec: 'audio_end',
    timerStartsAfterAudio: 'timer_after_audio',
    imagePath: 'image_file',
    audioPath: 'audio_file',
  };
  return map[path] ?? path;
}

const truthy = (v: string) => /^(1|true|yes|y|այո|x)$/i.test(v.trim());

function num(v: string): number | null {
  if (!v.trim()) return null;
  const n = Number(v.replace(',', '.'));
  return Number.isFinite(n) ? n : Number.NaN;
}

/** Media files from an uploaded zip, keyed by lower-case base name. */
export function readMediaZip(buffer: Buffer | undefined): Map<string, { name: string; data: Buffer }> {
  const out = new Map<string, { name: string; data: Buffer }>();
  if (!buffer) return out;
  const zip = new AdmZip(buffer);
  for (const entry of zip.getEntries()) {
    if (entry.isDirectory) continue;
    const name = basename(entry.entryName);
    if (name.startsWith('.') || name.startsWith('__MACOSX')) continue;
    out.set(name.toLowerCase(), { name, data: entry.getData() });
  }
  return out;
}

interface Prepared {
  result: ImportRowResult;
  input?: QuestionInput;
  topic?: { hy: string; en: string };
  media: { image?: string; audio?: string };
}

function prepareRow(row: SheetRow, rowNumber: number, media: Map<string, { name: string; data: Buffer }>): Prepared {
  const get = (k: string) => (row[k] ?? '').trim();
  const warnings: I18nMessage[] = [];
  const topicHy = get('topic_hy');
  const topicEn = get('topic_en');
  const kind = get('kind').toLowerCase();
  const correct = num(get('correct'));

  const prepared: Prepared = {
    result: {
      row: rowNumber,
      ok: false,
      errors: [],
      warnings,
      preview: { kind, rounds: get('rounds'), topic: topicHy, text_hy: get('text_hy'), text_en: get('text_en') },
    },
    media: {},
  };

  const resolveMedia = (col: 'image_file' | 'audio_file', expected: 'image' | 'audio'): string | null => {
    const name = get(col);
    if (!name) return null;
    const file = media.get(basename(name).toLowerCase());
    if (file) {
      const mime = mimeFromFilename(file.name);
      if (!mime || kindOfMime(mime) !== expected) {
        prepared.result.errors.push({ path: col, key: 'errors.mediaType' });
        return null;
      }
      prepared.media[expected] = file.name;
      return `pending:${file.name}`;
    }
    if (mediaExists(name)) return name;
    warnings.push({ key: 'admin.import.mediaMissing', params: { file: name } });
    return null;
  };

  const raw = {
    kind,
    rounds: get('rounds')
      .split(/[|,;\s]+/)
      .map((s) => s.toLowerCase())
      .filter(Boolean),
    topicId: topicHy ? 'pending-topic' : null,
    points: get('points') ? Number(get('points')) : 1,
    text_hy: get('text_hy'),
    text_en: get('text_en'),
    options_hy: kind === 'mc' ? [1, 2, 3, 4].map((i) => get(`option${i}_hy`)) : null,
    options_en: kind === 'mc' ? [1, 2, 3, 4].map((i) => get(`option${i}_en`)) : null,
    correctIndex: kind === 'mc' && correct !== null && !Number.isNaN(correct) ? correct - 1 : null,
    answer_hy: get('answer_hy'),
    answer_en: get('answer_en'),
    hostNote_hy: get('host_note_hy'),
    hostNote_en: get('host_note_en'),
    imagePath: resolveMedia('image_file', 'image'),
    audioPath: resolveMedia('audio_file', 'audio'),
    audioStartSec: num(get('audio_start')),
    audioEndSec: num(get('audio_end')),
    timerStartsAfterAudio: truthy(get('timer_after_audio')),
  };

  if (kind === 'mc' && (correct === null || Number.isNaN(correct) || correct < 1 || correct > 4)) {
    prepared.result.errors.push({ path: 'correct', key: 'admin.import.correctRange' });
  }
  if (topicHy && !topicEn) prepared.result.errors.push({ path: 'topic_en', key: 'errors.required' });

  const parsed = questionInputSchema.safeParse(raw);
  if (!parsed.success) {
    for (const e of toFieldErrors(parsed.error)) prepared.result.errors.push({ ...e, path: columnFor(e.path) });
  }
  if (prepared.result.errors.length === 0 && parsed.success) {
    prepared.input = parsed.data;
    if (topicHy) prepared.topic = { hy: topicHy, en: topicEn };
    prepared.result.ok = true;
  }
  return prepared;
}

/** Validate every row; when `commit` is true, import the valid ones. */
export function importQuestions(
  repo: Repo,
  rows: SheetRow[],
  mediaZip: Buffer | undefined,
  commit: boolean,
): ImportReport {
  const media = readMediaZip(mediaZip);
  const prepared = rows.map((row, i) => prepareRow(row, i + 2, media));
  const valid = prepared.filter((p) => p.result.ok);
  let imported = 0;

  if (commit && valid.length > 0) {
    const stored = new Map<string, string>();
    const storeOnce = (name: string) => {
      let file = stored.get(name);
      if (!file) {
        const entry = media.get(name.toLowerCase())!;
        file = storeMedia(entry.data, mimeFromFilename(entry.name)!).file;
        stored.set(name, file);
      }
      return file;
    };
    repo.db.transaction(() => {
      for (const p of valid) {
        const input = { ...p.input! };
        input.topicId = p.topic ? repo.ensureTopic(p.topic.hy, p.topic.en).id : null;
        if (p.media.image) input.imagePath = storeOnce(p.media.image);
        if (p.media.audio) input.audioPath = storeOnce(p.media.audio);
        repo.createQuestion(input);
        imported++;
      }
    });
  }

  return {
    rows: prepared.map((p) => p.result),
    valid: valid.length,
    invalid: prepared.length - valid.length,
    imported,
  };
}

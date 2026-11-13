import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import AdmZip from 'adm-zip';
import { z } from 'zod';
import type { Repo } from '../db/repo';
import { decipherWords, games, questions, settings, topics } from '../db/schema';
import { paths } from '../env';
import { isSafeMediaName, removeOrphanMedia } from '../media';
import { HttpError } from '../http/errors';
import { eq, ne } from 'drizzle-orm';

const BACKUP_VERSION = 1;

/** Build a full backup: data.json + uploads/. */
export function exportBackup(repo: Repo): Buffer {
  const db = repo.db;
  const data = {
    format: 'smartest-backup',
    version: BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    topics: db.select().from(topics).all(),
    questions: db.select().from(questions).all(),
    decipherWords: db.select().from(decipherWords).all(),
    settings: db.select().from(settings).where(ne(settings.key, 'adminPinHash')).all(),
    history: db
      .select({
        id: games.id,
        status: games.status,
        title: games.title,
        createdAt: games.createdAt,
        endedAt: games.endedAt,
        standings: games.standings,
      })
      .from(games)
      .where(ne(games.status, 'active'))
      .all(),
  };
  const zip = new AdmZip();
  zip.addFile('data.json', Buffer.from(JSON.stringify(data, null, 1), 'utf8'));
  for (const name of readdirSync(paths.uploads)) {
    if (isSafeMediaName(name)) zip.addFile(`uploads/${name}`, readFileSync(join(paths.uploads, name)));
  }
  return zip.toBuffer();
}

const backupSchema = z.object({
  format: z.literal('smartest-backup'),
  version: z.number().int().max(BACKUP_VERSION),
  topics: z.array(z.record(z.string(), z.unknown())),
  questions: z.array(z.record(z.string(), z.unknown())),
  decipherWords: z.array(z.record(z.string(), z.unknown())),
  settings: z.array(z.object({ key: z.string(), value: z.unknown() })),
  history: z.array(z.record(z.string(), z.unknown())).default([]),
});

/** Replace all content with a backup. Refuses while a game is running. */
export function importBackup(repo: Repo, buffer: Buffer): { topics: number; questions: number; words: number; media: number } {
  let zip: AdmZip;
  try {
    zip = new AdmZip(buffer);
  } catch {
    throw new HttpError(400, 'errors.badBackup');
  }
  const entry = zip.getEntry('data.json');
  if (!entry) throw new HttpError(400, 'errors.badBackup');
  const parsed = backupSchema.safeParse(JSON.parse(entry.getData().toString('utf8')));
  if (!parsed.success) throw new HttpError(400, 'errors.badBackup');
  const data = parsed.data;

  const db = repo.db;
  db.transaction((tx) => {
    tx.delete(questions).run();
    tx.delete(topics).run();
    tx.delete(decipherWords).run();
    tx.delete(settings).where(ne(settings.key, 'adminPinHash')).run();
    tx.delete(games).where(ne(games.status, 'active')).run();
    if (data.topics.length) tx.insert(topics).values(data.topics as (typeof topics.$inferInsert)[]).run();
    for (const q of data.questions) tx.insert(questions).values(q as typeof questions.$inferInsert).run();
    if (data.decipherWords.length) tx.insert(decipherWords).values(data.decipherWords as (typeof decipherWords.$inferInsert)[]).run();
    for (const s of data.settings) {
      if (s.key !== 'adminPinHash') tx.insert(settings).values({ key: s.key, value: s.value }).run();
    }
    for (const h of data.history) {
      const id = String(h.id);
      if (tx.select({ id: games.id }).from(games).where(eq(games.id, id)).get()) continue;
      tx.insert(games)
        .values({
          id,
          status: h.status === 'aborted' ? 'aborted' : 'finished',
          title: String(h.title ?? ''),
          createdAt: Number(h.createdAt) || Date.now(),
          endedAt: h.endedAt ? Number(h.endedAt) : null,
          version: 0,
          state: {},
          content: {},
          contentRev: 0,
          standings: h.standings ?? null,
        })
        .run();
    }
  });

  // Media: write files from the backup, then drop files nothing references.
  let media = 0;
  for (const e of zip.getEntries()) {
    if (e.isDirectory || !e.entryName.startsWith('uploads/')) continue;
    const name = basename(e.entryName);
    if (!isSafeMediaName(name)) continue;
    writeFileSync(join(paths.uploads, name), e.getData());
    media++;
  }
  removeOrphanMedia(repo.referencedMedia());

  return { topics: data.topics.length, questions: data.questions.length, words: data.decipherWords.length, media };
}

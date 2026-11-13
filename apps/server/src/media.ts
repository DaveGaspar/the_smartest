import { randomUUID } from 'node:crypto';
import { existsSync, readdirSync, unlinkSync, writeFileSync } from 'node:fs';
import { extname, join } from 'node:path';
import { UPLOAD_LIMITS } from '@smartest/shared';
import { paths } from './env';
import { HttpError } from './http/errors';

export type MediaKind = 'image' | 'audio';

const EXT_BY_MIME: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'image/svg+xml': 'svg',
  'audio/mpeg': 'mp3',
  'audio/mp3': 'mp3',
  'audio/ogg': 'ogg',
  'audio/wav': 'wav',
  'audio/x-wav': 'wav',
  'audio/wave': 'wav',
  'audio/mp4': 'm4a',
  'audio/x-m4a': 'm4a',
  'audio/aac': 'aac',
  'audio/webm': 'webm',
  'audio/flac': 'flac',
};

const MIME_BY_EXT: Record<string, string> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  gif: 'image/gif',
  svg: 'image/svg+xml',
  mp3: 'audio/mpeg',
  ogg: 'audio/ogg',
  oga: 'audio/ogg',
  wav: 'audio/wav',
  m4a: 'audio/mp4',
  aac: 'audio/aac',
  webm: 'audio/webm',
  flac: 'audio/flac',
};

export function mimeFromFilename(name: string): string | undefined {
  return MIME_BY_EXT[extname(name).slice(1).toLowerCase()];
}

export function kindOfMime(mime: string): MediaKind | null {
  if ((UPLOAD_LIMITS.imageMimes as readonly string[]).includes(mime)) return 'image';
  if ((UPLOAD_LIMITS.audioMimes as readonly string[]).includes(mime)) return 'audio';
  return null;
}

/** Validate type and size, then store under a random name. Returns the stored file name. */
export function storeMedia(buffer: Buffer, mime: string, expected?: MediaKind): { file: string; kind: MediaKind } {
  const kind = kindOfMime(mime);
  if (!kind || (expected && kind !== expected)) throw new HttpError(415, 'errors.mediaType');
  const limit = kind === 'image' ? UPLOAD_LIMITS.imageBytes : UPLOAD_LIMITS.audioBytes;
  if (buffer.length > limit) {
    throw new HttpError(413, 'errors.mediaTooLarge', { mb: Math.round(limit / 1024 / 1024) });
  }
  const file = `${randomUUID()}.${EXT_BY_MIME[mime] ?? 'bin'}`;
  writeFileSync(join(paths.uploads, file), buffer);
  return { file, kind };
}

/** A stored media name is a plain file name (no paths). */
export function isSafeMediaName(name: string): boolean {
  return /^[\w.-]+$/.test(name) && !name.startsWith('.');
}

export function mediaExists(name: string): boolean {
  return isSafeMediaName(name) && existsSync(join(paths.uploads, name));
}

/** Delete upload files not in `keep`. */
export function removeOrphanMedia(keep: Set<string>): number {
  let removed = 0;
  for (const name of readdirSync(paths.uploads)) {
    if (!keep.has(name)) {
      try {
        unlinkSync(join(paths.uploads, name));
        removed++;
      } catch {
        /* in use or already gone */
      }
    }
  }
  return removed;
}

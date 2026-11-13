import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const HOOK = join(import.meta.dirname, '..', '.githooks', 'commit-msg');

function runHook(message: string): { code: number; message: string; stderr: string } {
  const file = join(mkdtempSync(join(tmpdir(), 'commit-msg-')), 'MSG');
  writeFileSync(file, message, 'utf8');
  try {
    execFileSync(process.execPath, [HOOK, file], { stdio: 'pipe' });
    return { code: 0, message: readFileSync(file, 'utf8'), stderr: '' };
  } catch (err) {
    const e = err as { status: number; stderr: Buffer };
    return { code: e.status, message: readFileSync(file, 'utf8'), stderr: e.stderr.toString() };
  }
}

describe('commit-msg hook', () => {
  it('accepts a short message unchanged', () => {
    const r = runHook('Add round 1 reveal with answer distribution bars\n');
    expect(r.code).toBe(0);
    expect(r.message).toBe('Add round 1 reveal with answer distribution bars\n');
  });

  it('strips Claude attribution lines', () => {
    const r = runHook(
      [
        'Add lobby QR code',
        '',
        '🤖 Generated with [Claude Code](https://claude.com/claude-code)',
        'Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>',
        'co-authored-by: Someone <someone@anthropic.com>',
        'Claude-Session: https://claude.ai/code/session_123',
        'Co-Authored-By: Jane Doe <jane@example.com>',
        '',
      ].join('\n'),
    );
    expect(r.code).toBe(0);
    expect(r.message).not.toMatch(/claude|anthropic/i);
    expect(r.message).toContain('Co-Authored-By: Jane Doe <jane@example.com>');
    expect(r.message.startsWith('Add lobby QR code')).toBe(true);
  });

  it('rejects messages longer than 25 words', () => {
    const words = Array.from({ length: 26 }, (_, i) => `w${i}`).join(' ');
    const r = runHook(`${words}\n`);
    expect(r.code).toBe(1);
    expect(r.stderr).toMatch(/26 words/);
  });

  it('counts subject and body together, ignoring comments', () => {
    const subject = Array.from({ length: 20 }, (_, i) => `s${i}`).join(' ');
    const ok = runHook(`${subject}\n\nfive more words right here\n# lots of comment words that never count at all\n`);
    expect(ok.code).toBe(0);
    const tooLong = runHook(`${subject}\n\nsix more words right here now\n`);
    expect(tooLong.code).toBe(1);
  });

  it('ignores everything below the scissors line', () => {
    const r = runHook('Fix timer\n# ------------------------ >8 ------------------------\n' + 'diff '.repeat(100));
    expect(r.code).toBe(0);
  });

  it('rejects an empty message', () => {
    expect(runHook('\n# only a comment\n').code).toBe(1);
    expect(runHook('Co-Authored-By: Claude <noreply@anthropic.com>\n').code).toBe(1);
  });
});

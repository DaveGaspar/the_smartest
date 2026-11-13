import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import translations from './translations.json';

type Tree = { [key: string]: string | Tree };

function keyPaths(tree: Tree, prefix = ''): string[] {
  return Object.entries(tree).flatMap(([k, v]) =>
    typeof v === 'string' ? [`${prefix}${k}`] : keyPaths(v, `${prefix}${k}.`),
  );
}

const hy = keyPaths(translations.hy as Tree).sort();
const en = keyPaths(translations.en as Tree).sort();

describe('translations.json', () => {
  it('has identical key trees for hy and en', () => {
    expect(hy.filter((k) => !en.includes(k)), 'missing in en').toEqual([]);
    expect(en.filter((k) => !hy.includes(k)), 'missing in hy').toEqual([]);
  });

  it('groups keys by surface', () => {
    for (const lang of [translations.hy, translations.en]) {
      expect(Object.keys(lang).sort()).toEqual(['admin', 'common', 'dashboard', 'errors', 'player', 'rounds']);
    }
  });

  it('has no empty strings', () => {
    const values = (t: Tree): string[] => Object.values(t).flatMap((v) => (typeof v === 'string' ? [v] : values(v)));
    for (const v of [...values(translations.hy as Tree), ...values(translations.en as Tree)]) {
      expect(v.trim()).not.toBe('');
    }
  });

  it('uses the same interpolation variables in both languages', () => {
    const get = (t: Tree, path: string) => path.split('.').reduce<Tree | string>((n, k) => (n as Tree)[k]!, t) as string;
    const vars = (s: string) => [...s.matchAll(/\{\{(\w+)\}\}/g)].map((m) => m[1]).sort();
    for (const key of hy) {
      expect(vars(get(translations.en as Tree, key)), key).toEqual(vars(get(translations.hy as Tree, key)));
    }
  });

  it('defines every key used in the source with a literal t("…") call', () => {
    const srcDir = join(import.meta.dirname, '..');
    const files: string[] = [];
    const walk = (dir: string) => {
      for (const name of readdirSync(dir)) {
        const p = join(dir, name);
        if (statSync(p).isDirectory()) walk(p);
        else if (/\.tsx?$/.test(name) && !name.endsWith('.test.ts')) files.push(p);
      }
    };
    walk(srcDir);
    const keys = new Set(hy.map((k) => k.replace(/_(one|other|zero|two|few|many)$/, '')));
    const missing: string[] = [];
    for (const file of files) {
      const src = readFileSync(file, 'utf8');
      for (const m of src.matchAll(/\bt\(\s*['"]([a-zA-Z0-9_.]+)['"]/g)) {
        if (!keys.has(m[1]!)) missing.push(`${m[1]} (${file.slice(srcDir.length + 1)})`);
      }
    }
    expect(missing).toEqual([]);
  });
});

describe('server and engine messages', () => {
  it('has a translation for every key the server or engine can send', () => {
    const repo = join(import.meta.dirname, '..', '..', '..', '..');
    const roots = [join(repo, 'packages', 'shared', 'src'), join(repo, 'apps', 'server', 'src')];
    const files: string[] = [];
    const walk = (dir: string) => {
      for (const name of readdirSync(dir)) {
        const p = join(dir, name);
        if (statSync(p).isDirectory()) walk(p);
        else if (/\.ts$/.test(name) && !/\.test\.ts$/.test(name)) files.push(p);
      }
    };
    roots.forEach(walk);
    const keys = new Set(hy.map((k) => k.replace(/_(one|other)$/, '')));
    const missing = new Set<string>();
    for (const file of files) {
      const src = readFileSync(file, 'utf8');
      for (const m of src.matchAll(/['"`]((?:errors|admin\.(?:warn|notice|import))\.[A-Za-z0-9_.]+)['"`]/g)) {
        if (!keys.has(m[1]!)) missing.add(m[1]!);
      }
      if (file.endsWith('primary.ts')) {
        for (const m of src.matchAll(/\bp\('(\w+)'/g)) if (!keys.has(`admin.primary.${m[1]}`)) missing.add(`admin.primary.${m[1]}`);
      }
    }
    expect([...missing]).toEqual([]);
  });

  it('has a label for every game phase', () => {
    const phases = ['LOBBY', 'R1_INTRO', 'R1_QUESTION', 'R1_REVEAL', 'R1_RESULTS', 'TIEBREAK_INTRO', 'TIEBREAK_QUESTION', 'TIEBREAK_REVEAL', 'DECIPHER_INTRO', 'DECIPHER', 'DECIPHER_RESULTS', 'R2_INTRO', 'R2_TOPIC_PICK', 'R2_TURN', 'R2_TURN_END', 'R2_RESULTS', 'R3_INTRO', 'R3_PICK', 'R3_QUESTION', 'R3_RESULT', 'R3_SCOREBOARD', 'R3_RESULTS', 'WINNER', 'ABORTED'];
    for (const p of phases) expect(hy, p).toContain(`rounds.${p}`);
  });
});

describe('Armenian plurals', () => {
  it('uses the categories Intl reports for hy', () => {
    const rules = new Intl.PluralRules('hy');
    expect(rules.resolvedOptions().pluralCategories.sort()).toEqual(['one', 'other']);
    // CLDR: 0 and 1 are "one" in Armenian.
    expect(rules.select(0)).toBe('one');
    expect(rules.select(1)).toBe('one');
    expect(rules.select(2)).toBe('other');
  });

  it('renders plural keys correctly', async () => {
    const { default: i18n } = await import('i18next');
    const inst = i18n.createInstance();
    await inst.init({ resources: { hy: { translation: translations.hy }, en: { translation: translations.en } }, lng: 'hy' });
    expect(inst.t('common.players', { count: 1 })).toBe('1 մասնակից');
    expect(inst.t('common.players', { count: 5 })).toBe('5 մասնակից');
    expect(inst.t('dashboard.joined', { count: 0 })).toBe('Միացել է 0 մասնակից');
    await inst.changeLanguage('en');
    expect(inst.t('common.players', { count: 1 })).toBe('1 player');
    expect(inst.t('common.players', { count: 5 })).toBe('5 players');
    expect(inst.t('common.players', { count: 0 })).toBe('0 players');
  });
});

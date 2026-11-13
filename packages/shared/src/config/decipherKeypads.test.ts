import { describe, expect, it } from 'vitest';
import { DECIPHER_KEYPADS } from './decipherKeypads';

// Independent alphabet definitions, so a typo in the keypad config is caught.
const ARMENIAN_CAPITALS = Array.from({ length: 0x0556 - 0x0531 + 1 }, (_, i) => String.fromCodePoint(0x0531 + i));
const LATIN_CAPITALS = Array.from({ length: 26 }, (_, i) => String.fromCharCode(65 + i));

describe.each([
  ['hy', ARMENIAN_CAPITALS],
  ['en', LATIN_CAPITALS],
] as const)('%s keypad', (lang, alphabet) => {
  const keys = Object.entries(DECIPHER_KEYPADS[lang]);
  const letters = keys.flatMap(([, l]) => [...l]);

  it('has every letter of the alphabet exactly once', () => {
    for (const letter of alphabet) {
      expect(letters.filter((l) => l === letter), `letter ${letter}`).toHaveLength(1);
    }
    expect(letters).toHaveLength(alphabet.length);
  });

  it('uses only digit keys 2–9, each with at least one letter', () => {
    for (const [digit, l] of keys) {
      expect(Number(digit)).toBeGreaterThanOrEqual(2);
      expect(Number(digit)).toBeLessThanOrEqual(9);
      expect(l.length).toBeGreaterThan(0);
    }
  });

  it('has only uppercase single letters', () => {
    for (const l of letters) {
      expect([...l]).toHaveLength(1);
      expect(l).toBe(l.toLocaleUpperCase());
    }
  });
});

it('Armenian alphabet has 38 capitals', () => {
  expect(ARMENIAN_CAPITALS).toHaveLength(38);
  expect(ARMENIAN_CAPITALS[0]).toBe('Ա');
  expect(ARMENIAN_CAPITALS.at(-1)).toBe('Ֆ');
});

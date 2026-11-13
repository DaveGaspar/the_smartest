import { describe, expect, it } from 'vitest';
import { encodeWord, getKeypad, guessMatches, normalizeWord, validateWord } from './decipher';

describe('decipher keypad helpers', () => {
  it('lists keys in digit order', () => {
    expect(getKeypad('en').map((k) => k.digit)).toEqual([2, 3, 4, 5, 6, 7, 8, 9]);
  });

  it('normalises Armenian words to uppercase', () => {
    expect(normalizeWord('  մայր ', 'hy')).toBe('ՄԱՅՐ');
    expect(normalizeWord('Hello', 'en')).toBe('HELLO');
  });

  it('encodes words with the keypad', () => {
    expect(encodeWord('ՄԱՅՐ', 'hy')).toEqual([5, 2, 6, 8]);
    expect(encodeWord('cat', 'en')).toEqual([2, 2, 8]);
    expect(encodeWord('ջուր', 'hy')).toEqual([7, 6, 8, 8]);
  });

  it('rejects letters that are not on the keypad', () => {
    expect(validateWord('ՄԱՅՐ', 'hy').ok).toBe(true);
    expect(validateWord('CAT1', 'en')).toMatchObject({ ok: false, invalid: ['1'] });
    expect(validateWord('ՄԵԾ ՄԱՅՐ', 'hy')).toMatchObject({ ok: false, invalid: [' '] });
    expect(validateWord('', 'hy').ok).toBe(false);
    expect(validateWord('ՄԱՅՐ', 'en').ok).toBe(false);
  });

  it('rejects the ligature և even though it uppercases to valid letters', () => {
    expect('և'.toUpperCase()).toBe('ԵՒ');
    const check = validateWord('Երևան', 'hy');
    expect(check.ok).toBe(false);
    expect(check.invalid).toContain('և');
    expect(validateWord('ԵՐԵՎԱՆ', 'hy').ok).toBe(true);
  });

  it('matches guesses case-insensitively', () => {
    expect(guessMatches('մայր', 'ՄԱՅՐ', 'hy')).toBe(true);
    expect(guessMatches('մայրը', 'ՄԱՅՐ', 'hy')).toBe(false);
    expect(guessMatches('երևան', 'ԵՐԵՎԱՆ', 'hy')).toBe(false);
  });
});

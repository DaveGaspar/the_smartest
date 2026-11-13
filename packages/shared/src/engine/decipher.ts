import { DECIPHER_KEYPADS } from '../config/decipherKeypads';
import type { Lang } from '../types';

/** Armenian small ligature "և". Rejected by validation (it uppercases to two letters). */
export const ARMENIAN_LIGATURE_EW = 'և';

export interface KeypadKey {
  digit: number;
  letters: readonly string[];
}

/** Keys of a keypad in digit order. */
export function getKeypad(lang: Lang): KeypadKey[] {
  return Object.entries(DECIPHER_KEYPADS[lang])
    .map(([digit, letters]) => ({ digit: Number(digit), letters: letters as readonly string[] }))
    .sort((a, b) => a.digit - b.digit);
}

const digitMaps = new Map<Lang, Map<string, number>>();

/** letter → digit for a keypad. */
export function letterDigitMap(lang: Lang): Map<string, number> {
  let map = digitMaps.get(lang);
  if (!map) {
    map = new Map();
    for (const key of getKeypad(lang)) for (const letter of key.letters) map.set(letter, key.digit);
    digitMaps.set(lang, map);
  }
  return map;
}

/** Trim, NFC-normalise and uppercase a word for storage and comparison. */
export function normalizeWord(raw: string, lang: Lang): string {
  const trimmed = raw.normalize('NFC').trim();
  return lang === 'hy' ? trimmed.toLocaleUpperCase('hy-AM') : trimmed.toLocaleUpperCase('en-US');
}

export interface WordCheck {
  ok: boolean;
  normalized: string;
  /** Characters that aren't on the keypad (including spaces and the ligature և). */
  invalid: string[];
}

export function validateWord(raw: string, lang: Lang): WordCheck {
  const invalid = new Set<string>();
  // Check the raw text: "և".toUpperCase() is "ԵՒ", which would otherwise slip through.
  if (raw.includes(ARMENIAN_LIGATURE_EW)) invalid.add(ARMENIAN_LIGATURE_EW);
  const normalized = normalizeWord(raw, lang);
  const map = letterDigitMap(lang);
  for (const ch of normalized) if (!map.has(ch)) invalid.add(ch);
  return { ok: normalized.length > 0 && invalid.size === 0, normalized, invalid: [...invalid] };
}

/** Digit code for a word, e.g. "ՄԱՅՐ" → [5, 2, 6, 8]. Throws on letters not on the keypad. */
export function encodeWord(word: string, lang: Lang): number[] {
  const map = letterDigitMap(lang);
  return [...normalizeWord(word, lang)].map((ch) => {
    const digit = map.get(ch);
    if (digit === undefined) throw new Error(`Letter "${ch}" is not on the ${lang} keypad`);
    return digit;
  });
}

export function guessMatches(guess: string, answer: string, lang: Lang): boolean {
  if (guess.includes(ARMENIAN_LIGATURE_EW)) return false;
  return normalizeWord(guess, lang) === normalizeWord(answer, lang);
}

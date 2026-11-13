/**
 * Decipher keypads: which letters sit on which digit key.
 *
 * THIS IS THE ONLY PLACE THE GROUPING LIVES. The dashboard legend, the phone keypad,
 * the encoder and word validation all read from here, so rebalancing the Armenian keypad
 * means editing only the `hy` entry below.
 *
 * Rules (checked by decipherKeypads.test.ts):
 * - every letter of the alphabet appears on exactly one key
 * - keys are digits 2–9, each with at least one letter
 * - letters are uppercase
 */
export const DECIPHER_KEYPADS = {
  // Placeholder grouping: rebalance freely.
  hy: {
    2: ['Ա', 'Բ', 'Գ', 'Դ', 'Ե'],
    3: ['Զ', 'Է', 'Ը', 'Թ', 'Ժ'],
    4: ['Ի', 'Լ', 'Խ', 'Ծ', 'Կ'],
    5: ['Հ', 'Ձ', 'Ղ', 'Ճ', 'Մ'],
    6: ['Յ', 'Ն', 'Շ', 'Ո', 'Չ'],
    7: ['Պ', 'Ջ', 'Ռ', 'Ս', 'Վ'],
    8: ['Տ', 'Ր', 'Ց', 'Ւ', 'Փ'],
    9: ['Ք', 'Օ', 'Ֆ'],
  },
  // Standard phone keypad.
  en: {
    2: ['A', 'B', 'C'],
    3: ['D', 'E', 'F'],
    4: ['G', 'H', 'I'],
    5: ['J', 'K', 'L'],
    6: ['M', 'N', 'O'],
    7: ['P', 'Q', 'R', 'S'],
    8: ['T', 'U', 'V'],
    9: ['W', 'X', 'Y', 'Z'],
  },
} as const satisfies Record<'hy' | 'en', Record<number, readonly string[]>>;

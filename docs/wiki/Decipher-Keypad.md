# Decipher Keypad

The Decipherer shows a word as digits, phone-keypad style: each digit stands for a group of letters.
The **only** place the grouping is defined is:

**`packages/shared/src/config/decipherKeypads.ts`**

The dashboard legend, the phone keypad, the encoder, the word validation and the admin's code preview
all read from it. Changing the grouping needs no other edits.

## Current Armenian grouping (a placeholder)

```
2: Ա Բ Գ Դ Ե    3: Զ Է Ը Թ Ժ    4: Ի Լ Խ Ծ Կ    5: Հ Ձ Ղ Ճ Մ
6: Յ Ն Շ Ո Չ    7: Պ Ջ Ռ Ս Վ    8: Տ Ր Ց Ւ Փ    9: Ք Օ Ֆ
```

English uses the standard phone keypad (2 ABC … 9 WXYZ).

## Rebalancing

1. Edit the `hy` entry, moving letters between keys:

   ```ts
   hy: {
     2: ['Ա', 'Բ', 'Գ', 'Դ'],
     3: ['Ե', 'Զ', 'Է', 'Ը'],
     // …
   },
   ```

2. Run the tests:

   ```bash
   npm test
   ```

   `decipherKeypads.test.ts` checks that every one of the 38 capital letters (Ա … Ֆ) appears
   **exactly once**, that keys are digits 2–9, and that every key has at least one letter.
3. Rebuild (`npm run build`) or restart `npm run dev`.

Rules: use capital letters, one letter per entry, digits 2–9 only. You may use fewer than eight keys.

## What changes for existing words

Stored decipher words keep working (every letter is still on some key), but their **codes** change.
The admin's *Decipher words* page shows the new codes. A game already in progress keeps working: the
code is computed from the word when it's shown.

## Words and the ligature և

Words are stored in capitals and compared after `toLocaleUpperCase('hy-AM')`. The ligature **և** isn't
on the keypad, so words containing it are rejected (it would otherwise turn into two letters, ԵՒ).
Write **ԵՎ** instead, e.g. ԵՐԵՎԱՆ.

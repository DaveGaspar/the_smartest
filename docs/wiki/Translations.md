# Translations

## One file

All interface text lives in **`apps/client/src/i18n/translations.json`**. There is no other place
for UI strings: the server sends only i18n keys (with parameters), and ESLint fails on literal text
in JSX.

```json
{
  "hy": { "common": { "next": "Հաջորդը" }, "player": { "join": "Միանալ" } },
  "en": { "common": { "next": "Next" },    "player": { "join": "Join" } }
}
```

Keys are grouped by surface: `common`, `dashboard`, `admin`, `player`, `rounds`, `errors`.

Question content (questions, options, answers, topic names, decipher words) is **not** in this file:
it's stored in the database with `_hy` / `_en` fields and shown in each viewer's language.

## Who chooses the language

| Screen | Language comes from |
|---|---|
| Dashboard | The admin toolbar's language switch (pushed live, saved with the game) |
| Admin | Its own toggle (top right), remembered in the browser |
| Phones | Each player's own toggle, remembered in the browser |

The default is Armenian. `<html lang>` follows the current language.

## Adding or changing a key

1. Add the key under **both** `hy` and `en`, in the same group.
2. Use it in a component: ``const { t } = useTranslation(); … t('player.join')``.
3. Run `npm run check`.

**Interpolation:** `"wifi": "Wi‑Fi: {{name}}"` → `t('dashboard.wifi', { name })`. Both languages must
use the same `{{variables}}`.

**Plurals:** add `_one` and `_other` forms and pass `count`:

```json
"players_one": "{{count}} player",
"players_other": "{{count}} players"
```

Armenian uses the categories `one` (0 and 1) and `other`; in Armenian the noun usually doesn't change
after a number, so both forms are often the same.

## Tests that guard the file

`apps/client/src/i18n/translations.test.ts` fails when:

- `hy` and `en` don't have identical key trees (the **parity test**);
- a value is empty, or the two languages use different `{{variables}}`;
- a literal `t('…')` key in the client code doesn't exist;
- the server or engine can send an error/notice key that has no translation;
- a game phase has no label.

## Server messages

Errors and notices from the server are `{ key, params }`, for example
`{ "key": "errors.nameTaken" }` or `{ "key": "errors.mediaTooLarge", "params": { "mb": 5 } }`.
The client translates them with `tMessage()` in `apps/client/src/i18n/index.ts`.

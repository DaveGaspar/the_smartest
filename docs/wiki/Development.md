# Development

## Setup

```bash
npm install
npm run db:migrate
npm run seed
npm run dev
```

`npm run dev` starts the API server (tsx watch, port `PORT`, default 3000) and the Vite dev server
(port 5173, bound to `0.0.0.0`). Vite proxies `/api`, `/socket.io` and `/uploads` to the API server,
so phones can join in dev too: use the **5173** URLs the server prints.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Server + client with hot reload |
| `npm run build` | Client (`apps/client/dist`) and server bundle (`apps/server/dist`) |
| `npm start` | Production server: client + API + sockets on one port |
| `npm run check` | Typecheck, lint and tests in every workspace — run before every commit |
| `npm test` / `npm run test:watch` | Vitest |
| `npm run db:migrate` | Apply migrations to `DATA_DIR/game.db` |
| `npm run db:generate` | Create a migration after changing `apps/server/src/db/schema.ts` |
| `npm run seed` | Add the demo content (skipped if it's already there) |
| `npm run bots -- …` | Simulated players (below) |
| `npm run screenshots -- …` | Refresh the README screenshots (below) |

## Tests

Vitest projects: `shared` (engine), `server` (repo, import, backups, sockets), `client`
(translations) and `repo` (the commit hook).

- **Engine:** round 1 scoring, re-grading, cut-offs and ties; every `resolveTie` branch including the
  fastest-answer fallback; decipher keypad encoding and normalisation; round 2 marks, undo and the
  judging window; round 3 line detection (all directions, edges, once per game), early-finish maths
  and spare replacement; question audio gating the timer; snapshot and restore; and five complete
  bot-played games that scan every public payload for leaked answers.
- **Server:** CRUD, CSV/XLSX template round trip and dry-run errors, backup round trip, and a socket
  test that checks real payloads for answers before the reveal and restores a game from the
  database.
- **Client:** translation key parity, interpolation variables, missing keys, plural forms.
- **Repo:** the commit-msg hook strips attribution and rejects long or empty messages.

## Bots

```bash
npm run bots -- --url http://localhost:3000 --players 12
```

Bots join the lobby, answer round 1 and tie-break questions at random after a random delay, try the
Decipherer (they can solve it only for the demo words), and pick topics and grid cells on their turn.
`--speed 2` makes them twice as fast. The host still drives the game from `/admin`, so one person can
play-test everything. Stop the bots with Ctrl+C (on Windows, closing their terminal also works).

## Screenshots

```bash
npm run screenshots -- --url http://localhost:3000 --pin 1234
```

Uses `playwright-core` with the Edge or Chrome already installed (no browser download). It
**aborts the current game**, opens a demo lobby, joins players and writes
`docs/screenshots/*.jpg`. On a machine without Edge/Chrome, run `npx playwright install chromium`
first.

## Script checks

- `npx shellcheck scripts/setup/*.sh` for the Linux scripts.
- If PowerShell 7 is installed, parse the Windows script:
  `pwsh -NoProfile -Command "[void][System.Management.Automation.Language.Parser]::ParseFile('scripts/setup/setup-windows.ps1', [ref]$null, [ref]$null)"`.
- `.gitattributes` keeps `.sh` and `.githooks/*` as LF and `.bat`/`.ps1` as CRLF.

## Conventions

- No literal UI strings: everything goes through `translations.json` (see [Translations](Translations.md)).
- The server is authoritative; clients send intents. Never put answers into `PublicState`.
- Validate every REST body and socket payload with the zod schemas in `packages/shared/src/schemas.ts`.
- The keypad grouping lives only in `packages/shared/src/config/decipherKeypads.ts`.
- No CDNs or external requests at runtime; fonts come from `@fontsource-variable/noto-sans-armenian`.

## Commit rules

These are in `CLAUDE.md` and enforced by tooling:

1. **Only the repository owner pushes.** No `git push`, no remote changes, no pull requests or
   releases from tools or assistants (`.claude/settings.json` denies them).
2. **No AI co-author lines.** The `commit-msg` hook removes `Co-Authored-By: Claude …`,
   "Generated with Claude Code" and `Claude-Session:` lines.
3. **At most 25 words** per commit message, subject and body together (`#` comment lines don't
   count). The hook rejects longer or empty messages. Prefer one imperative line.
4. **One repository** with npm workspaces; no submodules.

Activate the hook once per clone (the setup scripts do this):

```bash
git config core.hooksPath .githooks
```

The hook is a Node script, so Node must be on the `PATH` of whatever runs `git commit`.

# Architecture

## Layout

One git repository, npm workspaces:

```
apps/client/      React 19 + Vite + Tailwind v4 + shadcn/ui. One app, three routes:
  src/routes/dashboard/   /       projector (1920×1080 stage, scaled to fit)
  src/routes/admin/       /admin  host (live control, wizard, content, settings)
  src/routes/play/        /play   phones
  src/i18n/translations.json      the only UI strings
  src/lib/                socket, clock sync, API, sfx, hooks
apps/server/      Express + Socket.IO + SQLite (better-sqlite3 + Drizzle)
  src/game/orchestrator.ts   wraps the engine: dispatch, persist, timers, broadcast
  src/game/prepare.ts        draws questions and freezes a game's content
  src/http/                  REST routes     src/socket/   socket handlers
  src/db/                    schema, repo    drizzle/      SQL migrations
  src/import/                CSV/XLSX import, zip backups
  src/seed/                  demo content
packages/shared/  Types, socket contracts, zod schemas, constants and the pure engine
  src/engine/                game.ts (reducer), round1/decipherRound/round2/round3/tiebreak.ts,
                             results.ts, scores.ts, timer.ts, project.ts (role views)
  src/config/decipherKeypads.ts
scripts/          bots.ts, screenshots.ts, setup/
```

The server bundles `packages/shared` at build time (tsup); in development everything runs from
TypeScript sources (tsx, Vite).

## The engine

All game logic is a pure reducer in `packages/shared/src/engine/game.ts`:

```
reduce(state, action, { now, random }) → { state, effects }
```

No I/O, no clocks, no `Math.random` inside: time and randomness are passed in, so tests can replay a
game exactly. `effects` tells the server what to do next: sound cues for the dashboard, admin
notices, questions to mark as used, answer-key fixes to write back to the bank, event-log entries,
and whether the game just finished.

Actions are admin actions (validated with `adminActionSchema`), player intents (`playerIntentSchema`),
joins, timer expiries, "audio ended" from the dashboard, and `restore`.

**Scores are derived, never stored**: `computeScores()` recomputes them from revealed round 1
answers, round 2 marks, owned grid cells, the line bonus and admin adjustments. Re-grading a question
or undoing a mark therefore fixes every score automatically.

### Phases

```
LOBBY → R1_INTRO → (R1_QUESTION → R1_REVEAL) × N → R1_RESULTS ─┐
      ┌──────────────────────── [TIEBREAK_INTRO → (TIEBREAK_QUESTION → TIEBREAK_REVEAL)+] ◄─┘
      → DECIPHER_INTRO → DECIPHER → DECIPHER_RESULTS
      → R2_INTRO → (R2_TOPIC_PICK → R2_TURN → R2_TURN_END) per player per circle → R2_RESULTS → [TIEBREAK]
      → R3_INTRO → (R3_PICK → R3_QUESTION → R3_RESULT) per turn, R3_SCOREBOARD every 3 rounds
      → R3_RESULTS → [TIEBREAK] → WINNER                      (ABORTED from anywhere)
```

The admin's primary button sends `{ type: 'next', phase }`; the engine rejects it if the phase has
moved on (double taps). `primaryAction()` in `engine/primary.ts` gives the button's label per phase.
Timers only close answer windows; everything else is driven by the admin.

Results (`engine/results.ts`): the ranking is sorted by score, the boundary score at the advance
count finds `sure` players and `tied` players competing for `tieSlots`; a manual override replaces
the automatic outcome. `resolveTie()` / `tieStep()` in `engine/tiebreak.ts` implement the
sudden-death rules.

## Content is frozen per game

When a game is created, `prepare.ts` copies every question it will use (round 1 list, round 2 pools,
grid cells and spares, tie-break pool, decipher word, topic names) into `GameState.content`.
Editing or deleting bank questions mid-game can't break the running game, and a restore is exact.
`timesUsed` is bumped only when a question is actually shown.

## Role-filtered state

`engine/project.ts` builds three views, field by field:

| View | Receives |
|---|---|
| `AdminState` | The full `GameState` (answers, host notes, the decipher word), scores, online players, the primary action, warnings |
| `PublicState` (dashboard) | Questions without `correctIndex`, answers or host notes; the decipher code but not the word; reveals only in reveal phases |
| `PlayerState` | `PublicState` plus `me`: own answer, own result after the reveal, whether it's my turn, available topics |

Every change sends a full snapshot (the state is small). The engine tests play complete games and
scan every public payload for answers before the reveal; a socket test does the same over the wire.

## Socket events

Handshake `auth: { role: 'admin' | 'dashboard' | 'player', token? }`. Admin sockets need a valid admin
token; players send their stored player token to resume.

| Server → client | Payload |
|---|---|
| `state:admin` / `state:dashboard` / `state:player` | The role's snapshot (or `null` when there's no game) |
| `cue` | `{ name, playerId? }` — sound/animation cue for the dashboard |
| `notice` | `{ key, params? }` — admin toast |
| `session:invalid` | The stored player token is no longer valid (kicked, game closed) |

| Client → server | Payload / ack |
|---|---|
| `time:ping` | Client time → server time (clock offset) |
| `player:join` | `{ name, avatar }` → `{ playerId, token }` |
| `player:intent` | `r1Answer`, `tbAnswer`, `decipherGuess`, `pickTopic`, `pickCell` |
| `admin:action` | Any `AdminAction` (next, timer, display, volume, audio, regrade, scores, kick, rename, …) |
| `dashboard:audioEnded` | The clip's sequence number (starts a timer that waits for the audio) |

Acks are `{ ok: true, data? }` or `{ ok: false, error: { key, params? } }`; all payloads are validated
with zod.

## REST API

All under `/api`, admin token in `Authorization: Bearer …` (except login):

| Route | Purpose |
|---|---|
| `POST /admin/login`, `GET /admin/check` | PIN login (rate-limited) → token |
| `/topics`, `/questions`, `/words`, `POST /uploads` | Content CRUD and media uploads |
| `POST /questions/delete`, `/questions/reset-usage`, `/questions/:id/duplicate`, `/demo/delete` | Bulk actions |
| `/settings` (`GET`, `PUT`), `POST /settings/pin` | Game settings, admin PIN |
| `/game/setup/{auto,r1,r2-topics,grid,word}` | New-game wizard helpers |
| `POST /game`, `POST /game/quick`, `POST /game/close`, `GET /game/history` | Create, close and list games |
| `/io/backup` (`GET`, `POST`), `/io/template.{csv,xlsx}`, `POST /io/questions[?commit=1]` | Backups and spreadsheet import |

Uploaded media are served from `/uploads/` with a restrictive Content-Security-Policy.

## Timers and clock sync

The server stores deadlines as epoch milliseconds and runs one `setTimeout` for the current timer;
expiry is an engine action carrying the timer id, so stale expiries are ignored. Clients measure their
clock offset on connect (best of five `time:ping` round trips) and render the countdown locally. The
server enforces deadlines: late answers are rejected.

## Persistence and restore

SQLite in `DATA_DIR/game.db` (WAL mode). Tables: `topics`, `questions`, `decipher_words`, `settings`,
`games`, `game_players`, `game_events`.

Every transition runs in one transaction: the state snapshot (without the frozen content, which is
written only when it changes) is updated in `games`, and the action plus its log entries are appended
to `game_events`. Player tokens are stored hashed in `game_players`.

On startup the orchestrator loads the `active` game, re-registers player tokens and dispatches
`restore`, which **pauses** any running timer. The admin resumes it.

Admin tokens are HMAC-signed with a secret in `DATA_DIR/secret.key`, so they survive restarts.
Changing the PIN rotates the secret and signs everyone out.

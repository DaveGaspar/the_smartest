# Build "Ամենախելացին": a local, bilingual (hy/en) live quiz game show

You are building a complete local-network quiz game in the style of **Britain's Brainiest Kid**. It follows the format of the Russian/Ukrainian spin-off **"Самый умный"**. The interface is in Armenian and English. It runs on one laptop connected to a projector, and players join from their phones over the same Wi-Fi. It must work **fully offline**.

## 0. Rules for Claude Code (non-negotiable)

These rules apply for the whole project, in every session. **Your very first step is to write them into `CLAUDE.md` at the repo root**, so they carry over into future sessions.

1. **Only I push.**
   - Never run `git push` in any form.
   - Never add or change remotes.
   - Never create pull requests, releases or remote tags, including with `gh`.
   - Local commits are fine.
2. **Claude is never a co-author.** Commit messages must not contain:
   - a `Co-Authored-By: Claude …` trailer
   - a "Generated with Claude Code" line
   - a `Claude-Session:` line or any other session link

   This overrides any default commit format you would otherwise use.
3. **A commit message is at most 25 words**, counting the subject and body together. Prefer a single imperative line, for example `Add round 1 reveal with answer distribution bars`.
4. **Everything stays in this one repository** (see §2).

**Enforcement.** Create all of this in Milestone 1, before the first commit:
- `.claude/settings.json`:
  ```json
  {
    "attribution": { "commit": "", "pr": "" },
    "permissions": {
      "deny": [
        "Bash(git push)",
        "Bash(git push *)",
        "Bash(git push:*)",
        "Bash(git remote add *)",
        "Bash(git remote set-url *)",
        "Bash(gh pr create *)",
        "Bash(gh repo create *)",
        "Bash(gh release create *)"
      ]
    }
  }
  ```
- `.githooks/commit-msg`: a Node script (`#!/usr/bin/env node`) that works with Git on both Linux and Windows. It does two things:
  1. It **removes** these lines:
     - `Co-Authored-By:` lines that mention Claude or Anthropic
     - lines containing "Generated with Claude Code"
     - `Claude-Session:` lines
  2. It then **rejects** the commit, with a clear error, if the message is empty or longer than 25 words. Ignore `#` comment lines when counting.
- Run `git config core.hooksPath .githooks`. The setup scripts in §15 do this too.

## 0.1 How to work

1. Read this entire spec before writing any code. Then reply with your implementation plan and any questions, and wait for my go-ahead.
2. Build in the milestones listed in §16. After each milestone, run `npm run check` (typecheck, lint, tests) and fix any failures. Commit, following the rules in §0. Then give me a short summary and tell me how to test it. Then continue.
3. Everything marked **(decided)** is final. Don't change it without asking me. Everything marked **(default)** is a sensible default that should be easy to change in settings or config.
4. No hard-coded UI strings. Every user-visible string goes through i18n (see §10).

---

## 1. Overview

One Node server hosts three surfaces of a single React app:

| Route | Surface | Who uses it | Device |
|---|---|---|---|
| `/` | **Dashboard** | Guests/audience | Projector / TV, 16:9, read-only |
| `/admin` | **Admin** | Operator or host | Laptop for setup, tablet for live control (both must work well) |
| `/play` | **Player** | Contestants | Phones, portrait, via QR code on the LAN |

The server is **authoritative**. All game logic runs on the server. Clients send intents and render the state they receive.

---

## 2. Tech stack (decided)

- **Everything lives in one git repository (decided).** Initialise git once at the root. Don't create separate repos or git submodules for the client, server or shared code. There is one root `README.md`, `.gitignore`, `.env.example` and `package.json` (with all scripts), and one `npm install` at the root sets everything up.
- **Monorepo** inside that repo, with npm workspaces: `apps/client`, `apps/server`, `packages/shared`.
- **Client:** React 19 + Vite + TypeScript, react-router, zustand, **Tailwind CSS v4 + shadcn/ui**, `motion` (Framer Motion) for animation, `react-i18next`, `qrcode.react`, `canvas-confetti`.
- **Server:** Node 22+ (24 LTS recommended), Express, **Socket.IO** and TypeScript. Run with `tsx` in dev.
- **Shared package:** TypeScript types, the Socket.IO event contracts (`ServerToClientEvents` / `ClientToServerEvents`), zod schemas, constants, and the **pure game engine** (reducers and rule functions with no I/O).
- **Database:** **SQLite** via `better-sqlite3` and Drizzle ORM, with migrations. Data lives in `apps/server/data/` (gitignored): `game.db` and `uploads/`.
- **Validation:** zod on every REST body and socket payload.
- **Import:** `papaparse` for CSV and `exceljs` for .xlsx. Use a zip library such as `adm-zip` for full backups.
- **Uploads:** `multer`, with MIME and size checks (images ≤ 5 MB, audio ≤ 20 MB).
- **Tests:** Vitest, plus a bot script that simulates players (§14).
- **Offline:** No CDNs and no external APIs at runtime. Bundle the fonts through npm (`@fontsource/noto-sans-armenian` or its variable version, plus a heavy display weight for headings). All assets are local.

### Run modes
- `npm run dev` starts the server (tsx watch) and the Vite dev server together. Vite binds to `0.0.0.0` and proxies `/api`, `/socket.io` and `/uploads` to the server, so phones can join in dev too.
- `npm run build && npm start` makes Express serve the built client and the API on **one port** (default `3000`, bound to `0.0.0.0`).
- On startup, the server prints every LAN IPv4 URL, for example `Players: http://192.168.1.23:3000/play`.
- `.env.example` contains `PORT`, `ADMIN_PIN` and `DATA_DIR`.

### Suggested layout
```
apps/client/src/
  i18n/translations.json      ← the ONLY translations file
  i18n/index.ts
  routes/dashboard/  routes/admin/  routes/play/
  components/ui/  (shadcn)    components/game/ (shared game visuals)
  lib/socket.ts  lib/clock.ts  lib/audio.ts  lib/sfx.ts
  store/
apps/client/public/sfx/       (optional override sound files)
apps/server/src/
  index.ts  http/  socket/  game/ (orchestrator, timers, persistence)  db/  import/
packages/shared/src/
  types.ts  events.ts  schemas.ts  constants.ts
  engine/  (round1.ts, decipher.ts, round2.ts, round3.ts, tiebreak.ts, ...)
  config/decipherKeypads.ts
scripts/bots.ts
```

---

## 3. Connections, roles, state sync

- **Roles:** `dashboard`, `admin` and `player`, set in the Socket.IO handshake.
- **Admin auth (decided):** `POST /api/admin/login` with a PIN (from `ADMIN_PIN`) returns a token. The token is required for every admin REST call and admin socket connection, and is stored in localStorage. Rate-limit login attempts.
- **Player join:** The player enters a nickname (1–20 characters, Armenian or Latin, unique within the game) and optionally picks an emoji avatar from a fixed set. The server returns a `playerId` and a secret `playerToken`, which go into localStorage. On reconnect, the token restores the same player and the current screen. Joining is allowed only in the lobby.
- **Dashboard:** No auth and read-only. It reconnects automatically and restores the current scene without any visible glitch.
- **Role-filtered state:** The server holds the full `GameState` and derives `AdminState` (everything, including correct answers and host notes), `DashboardState` and a per-player `PlayerState`. **Players and the dashboard must never receive correct answers before the reveal.** Emit a full snapshot on every change (the state is small, so no diffing is needed).
- **Timers:** The server stores deadlines as epoch milliseconds. Each client measures its clock offset on connect with a ping round-trip and renders the countdown locally. The server enforces deadlines and rejects late answers.
- **Persistence and restore:** Persist every state transition to SQLite as a state snapshot plus an event log. If the server restarts mid-game, it restores the exact phase. Running timers are **paused** on restore, and the admin resumes them.

---

## 4. Game settings (default, editable in Admin → Settings)

| Setting | Default | Notes |
|---|---|---|
| `maxPlayers` | 12 | |
| `r1QuestionCount` | 18 | |
| `r1TimerSec` | 15 | |
| `r1AutoCloseWhenAllAnswered` | true | |
| `r1Advance` | 6 | |
| `decipherTimeLimitSec` | 90 | |
| `r2TopicsPerCircle` | 6 | 12 topics in total for 2 circles |
| `r2Circles` | 2 | |
| `r2TurnSec` | 60 | |
| `r2ShowQuestionOnDashboard` | true | |
| `r2Advance` | 3 | allowed: 2–4 |
| `r3TurnsPerPlayer` | 9 | |
| `r3GridSize` | 6 | 6×6 |
| `r3QuestionTimerSec` | 30 | 0 = no timer |
| `r3LineLength` | 5 | |
| `r3LineBonus` | 5 | once per game |
| `tiebreakTimerSec` | 15 | |
| `carryScoresBetweenRounds` | false | each round ranks by its own score |
| `appTitle_hy` / `appTitle_en` | "Ամենախելացին" / "The Brainiest" | |
| `wifiHint_hy` / `wifiHint_en` | "" | shown in the lobby, e.g. the network name |

Validate the settings against each other: advance counts must be less than the player count. If too few players join, the engine skips that elimination step and the admin is told.

---

## 5. Game flow (state machine in `packages/shared/engine`)

```
LOBBY → R1_INTRO → (R1_QUESTION → R1_REVEAL) × N → R1_RESULTS → [TIEBREAK]
      → DECIPHER_INTRO → DECIPHER → DECIPHER_RESULTS
      → R2_INTRO → for each circle: for each player in order: R2_TOPIC_PICK → R2_TURN → R2_TURN_END
      → R2_RESULTS → [TIEBREAK]
      → R3_INTRO → (R3_PICK → R3_QUESTION → R3_RESULT) per turn, with R3_SCOREBOARD after each full rotation of 3/6/9
      → [TIEBREAK] → WINNER
```
- **The admin drives every step** with one contextual primary button whose label changes ("Reveal answer", "Next question", "Show leaderboard", "Start Decipher", and so on). Only timers advance anything automatically, and all they do is close an answer window.
- The admin can always pause or resume the timer, add 10 seconds, skip the current question, show the leaderboard, end the round early, or abort the game (with confirmation).

### 5.1 Round 1: Qualifier (everyone, multiple choice on phones)
- Before the round, the admin auto-draws `r1QuestionCount` MC questions eligible for R1, preferring the least-used ones. The admin can review, swap and reorder them.
- **R1_QUESTION:**
  - The dashboard shows "5 / 18", the question text, its image, and the four options A–D. The options are colour-coded and labelled with letters, so colour-blind viewers can follow them.
  - The dashboard also shows the countdown and an "answered 8/12" counter, plus player tiles that light up when they lock in (names only, no answers).
  - Phones show the question text, the image, and four big buttons with the option text in the phone's language.
  - **One tap locks the answer in.** It can't be changed afterwards.
- The answer window closes when the timer ends, or when everyone has answered (if `r1AutoCloseWhenAllAnswered` is on).
- **R1_REVEAL:**
  - The dashboard highlights the correct option and shows bars for how many players picked each option.
  - Phones show ✓/✗ and the player's round score.
  - Each correct answer scores **+1 point (decided)**.
- **Re-grade:** If the answer key turns out to be wrong, the admin can change the correct option during the reveal, and scores are recomputed for that question.
- **R1_RESULTS:** An animated leaderboard. The top `r1Advance` advance. If there is a tie at the cutoff, run **TIEBREAK** among only the tied boundary players. The admin can manually override advancement before confirming.
- Eliminated players' phones switch to a **spectator view** with the live leaderboard and the current phase. They stay connected.

### 5.2 Decipherer: Armenian letter decoder (sets the order)
- Played by the players who advanced from R1.
- The admin picks a word from the decipher list, or takes a random unused one. The puzzle uses the **dashboard's current language**.
  - **hy (default):** the keypad below.
  - **en:** the standard phone keypad (2 ABC, 3 DEF, 4 GHI, 5 JKL, 6 MNO, 7 PQRS, 8 TUV, 9 WXYZ).
- Armenian keypad, defined in `packages/shared/config/decipherKeypads.ts`. **This grouping is a placeholder.** I will probably rebalance which letters go on which key, so the mapping must live **only in this one config file**:
  - The dashboard legend, the phone keypad, the encoder and word validation all read from it.
  - Changing the grouping must not require editing any other file.
  - Add a unit test that every letter of the alphabet appears exactly once across the keys.
  - The default grouping:
    ```
    2: Ա Բ Գ Դ Ե    3: Զ Է Ը Թ Ժ    4: Ի Լ Խ Ծ Կ    5: Հ Ձ Ղ Ճ Մ
    6: Յ Ն Շ Ո Չ    7: Պ Ջ Ռ Ս Վ    8: Տ Ր Ց Ւ Փ    9: Ք Օ Ֆ
    ```
  - Store words in uppercase and compare after `toLocaleUpperCase('hy-AM')`.
  - Validation rejects words containing letters that aren't in the keypad, including the ligature `և`.
- **Dashboard:**
  - the keypad legend (digit → letters) and the digit code (e.g. `7 5 6 8`)
  - empty letter boxes for the word length, and an optional hint
  - the timer, and a live finish order (names appear as players solve it)
- **Phone:**
  - Shows the code and a **custom on-screen letter keypad**, with letters grouped by digit. Don't rely on the phone having an Armenian keyboard installed.
  - The player taps letters to build the word, with backspace and submit buttons.
  - A wrong submission shakes the input, and the player can retry.
  - A correct submission records the server-side solve time.
- **Result:** Players are ranked by solve time. Players who didn't solve it come after everyone who did, ordered by their R1 score. This ranking sets **the topic-pick order in R2** and **the turn order and colours in R3**.
- The admin can end the decipher early or skip it (then the R1 ranking is used).

### 5.3 Round 2: Topic speed round (players answer aloud, admin judges)
- **Setup:** The admin selects 12 topics, 6 for each circle. Warn if a topic has fewer than about 25 unused R2 questions.
- **Each circle:** Players go in decipher order. For each player:
  1. **R2_TOPIC_PICK:** The active player picks a topic on their phone, or the admin picks for them. The dashboard shows the topic board. A picked topic shows the player's name and is then removed.
  2. **R2_TURN:** The admin taps **Start**, and a 60-second timer begins.
     - **Admin screen:** the current question, the **correct answer** and the host note in large type, plus three huge buttons: **✓ Correct (+1)**, **✗ Wrong** and **⏭ Pass**.
     - Any of those buttons immediately loads the next random unused question from the topic.
     - Keyboard shortcuts on laptop: `→`/`J` = correct, `←`/`K` = wrong, `↓`/`L` = pass.
     - **Undo last mark** button.
     - **Dashboard:** the active player large, the topic, the timer, this turn's score, and the question text (if `r2ShowQuestionOnDashboard` is on).
     - **Active player's phone:** "You're on, answer out loud!" with the timer and their score. Other players see who is playing.
  3. **Time's up:** The admin gets a 5-second prompt, "Was the last answer correct? ✓/✗", to judge the answer that was in flight when time ran out.
- **R2_RESULTS:** The top `r2Advance` advance, ranked by R2 score. Ties at the cutoff go to TIEBREAK.

### 5.4 Round 3: The final grid (6×6)
- **Finalists and colours:** in decipher order, 1st = **red**, 2nd = **yellow**, 3rd = **blue** (a 4th, if configured, is green).
- **Grid builder (admin, before the round):**
  - 6 rows, and **each row is one topic**, for example 5 topics plus "General knowledge".
  - Each row has **2 cells worth 1 point, 2 worth 2 points and 2 worth 3 points (decided)**. Positions are shuffled by default, and the admin can rearrange them.
  - Each cell is auto-assigned an R3 question with the matching topic and `points`, preferring the least-used ones. The admin can swap any cell's question.
  - Also reserve **spare questions** for each topic and point value, to replace questions after wrong answers. Warn if the spares run short.
- **Turns:** red → yellow → blue, repeated, with `r3TurnsPerPlayer` turns each.
  - **R3_PICK:** The active player's phone shows a mini grid of open cells to tap. The admin can pick on their behalf. The dashboard highlights the chosen cell.
  - **R3_QUESTION:** The dashboard zooms into the cell and shows the question (text, image, audio). The optional timer runs. The player answers aloud and the admin taps ✓/✗. There is an **Undo last mark** button.
  - **Correct:** The player gets the cell's points, and the cell is **permanently coloured** in their colour with a flip animation.
  - **Wrong:** 0 points. The cell stays open, and its question is replaced with a spare of the same topic and points, so it is never asked twice.
- **Line bonus:**
  - After each capture, check for `r3LineLength` (5) consecutive cells of one colour: horizontal, vertical, or either diagonal.
  - The **first** player to complete a line gets `+r3LineBonus` (5). This is **once per game** in total.
  - Animate the line on the dashboard.
- **Scoreboard interludes** come after each full rotation of 3, 6 and 9 turns per player.
- **Early finish:** After each turn, check whether the leader can still be caught. For each other player, the maximum possible score is `their score + remaining turns × 3 + bonus (if still unclaimed)`. If nobody can reach the leader's score, offer the admin **"End game: winner decided"**. Don't end the game automatically.
- If the grid runs out of open cells, the round ends.
- **End:** The highest R3 score wins. A tie goes to TIEBREAK.

### 5.5 TIEBREAK: sudden-death multiple choice (decided)
- **Function:** `resolveTie(tiedPlayers, slotsNeeded)`.
- Use MC questions flagged for the tie-breaker. Only the tied players' phones get answer buttons. The dashboard shows the tie-break scene, and everyone else watches.
- **After each question,** let `C` be the players who answered correctly:
  - **|C| == slots:** those players advance, and the tie is resolved.
  - **|C| > slots:** continue with only the players in C.
  - **0 < |C| < slots:** the players in C advance, `slots -= |C|`, and the others continue.
  - **|C| == 0:** nobody changes, so ask another question.
- **Fallback:** After 5 rounds without a resolution, the next question is decided by the **fastest correct answer**.
- Unit-test this thoroughly.

### 5.6 Admin overrides (always available)
The admin can always do these:
- adjust (±) or set any score in any round
- kick or rename a player
- force a player to advance or be eliminated
- undo the last ✓/✗ mark
- re-grade an R1 question

Every override is written to the event log.

---

## 6. Data model (SQLite)

- **topics:** `id`, `name_hy`, `name_en`, `emoji?`, `createdAt`.
- **questions:**
  - Identity and use: `id`, `kind` (`mc` | `open`), `rounds` (a set drawn from `r1`, `r2`, `r3`, `tiebreak`), `topicId?`, `points` (1–3, used by R3).
  - Text: `text_hy`, `text_en`.
  - Multiple choice: `options_hy[4]`, `options_en[4]`, `correctIndex`.
  - Open questions: `answer_hy`, `answer_en`.
  - Host notes: `hostNote_hy?`, `hostNote_en?`.
  - Media: `imagePath?`, `audioPath?`, `audioStartSec?`, `audioEndSec?`, `timerStartsAfterAudio` (bool).
  - Tracking: `timesUsed`, `lastUsedAt`, `isDemo`, `createdAt`, `updatedAt`.
  - Kinds by round: R1 and tie-breaker questions must be `mc`. R2 and R3 questions are normally `open`, and `mc` is allowed (the admin then sees the options).
- **decipher_words:** `id`, `word_hy`, `word_en`, `hint_hy?`, `hint_en?`, `timesUsed`.
- **games**, **game_players**, **game_events**, **settings**.
- **Question content must be bilingual, both languages required (decided):** Every text field (questions, options, answers, topic names, decipher words) needs both hy and en. Enforce this with shared zod schemas in the admin forms *and* in import.
- **Music questions:** A question can have an audio clip, such as a song to guess its origin or composer. Audio plays **only on the dashboard** (§11).

---

## 7. Admin (`/admin`)

The admin must be responsive. It is designed for a laptop for setup and a tablet (portrait or landscape, 768 px and wider) for live control. Touch targets are at least 44 px. Use shadcn/ui with a dark theme, kept clean and not neon. The admin has its own hy/en toggle.

**Sections:**
1. **Live control** (the default view during a game)
   - **Header:** the phase, round, question x/y, and a big timer with pause, resume and +10 s. It also shows connection status: whether the dashboard is connected, and players online/total with offline badges.
   - **Main area:** the current question with the **correct answer highlighted**, the host note, and image and audio controls (play, pause, restart, volume). A preview of the next question.
   - **The contextual primary "Next ▶" button**, large and always in the same place.
   - **Side panel:** a live scoreboard with ±1 buttons and a "set score" option for each player.
   - **Toolbar:**
     - **dashboard language (hy/en)**, which is pushed live to the dashboard
     - SFX mute, and master and music volume
     - "Show QR on dashboard" overlay
     - "Holding screen" toggle (shows the title card on the dashboard)
     - "End round early"
     - "Abort game"
2. **New game wizard:** settings → review and swap the R1 questions → pick the decipher word → choose the 12 R2 topics → build the final grid → open the lobby. Each step shows warnings when a question pool is too small.
3. **Players:** the list with status, rename, kick, and manual advance or eliminate.
4. **Question bank:**
   - A table with search, and filters by topic, round, kind, media (image or audio), usage and demo flag.
   - A create/edit form with **hy and en side by side**, plus image upload with preview and audio upload with preview and start/end trimming in seconds.
   - Duplicate, delete, bulk delete, "reset usage counts" and "delete all demo content".
5. **Topics:** CRUD.
6. **Decipher words:** CRUD, with live validation against the keypad mapping.
7. **Import / export:**
   - **Full backup:** export and import a `.zip` containing `data.json` and `uploads/`, for moving between laptops.
   - **CSV/XLSX import** of questions.
     - A template file can be downloaded.
     - A **dry-run preview** shows per-row errors before committing.
     - Topics are matched by `topic_hy` and created automatically if missing.
     - Media is referenced by filename and uploaded as a zip of media alongside the sheet, or attached later in the editor.
     - Template columns:
       ```
       kind, rounds (e.g. r1|tiebreak), topic_hy, topic_en, points, text_hy, text_en,
       option1_hy..option4_hy, option1_en..option4_en, correct (1-4),
       answer_hy, answer_en, host_note_hy, host_note_en,
       image_file, audio_file, audio_start, audio_end, timer_after_audio
       ```
8. **Settings:** everything in §4, plus changing the admin PIN.
9. **History:** past games with their final standings.

---

## 8. Dashboard (`/`)

- Designed at **1920×1080** and scaled to fit any 16:9 screen with letterboxing. Text must be readable from the back of a room: question text at least 48 px and options at least 36 px at 1080p.
- **First load:** a "Click to enable sound" overlay, to satisfy browser autoplay policies. After that the dashboard is hands-free.
- **Scenes** (animated transitions between all of them):
  - **Title / holding card** with the app title.
  - **Lobby:**
    - a big **QR code** and the URL (`http://<LAN-IP>:<port>/play`), plus the Wi-Fi hint
    - player tiles pop in as players join
    - if the server has several LAN IPs, the admin chooses which one to advertise
  - **Round intro cards:** the round title and a 1–2 line summary of the rules.
  - **R1:** the question, the reveal with distribution bars, an animated leaderboard (layout reorder), and the advancement reveal (eliminated players greyed out).
  - **Decipher:** the keypad legend, the code, the letter boxes, the timer, and the live finish order.
  - **R2:** the topic board, the turn view, the results.
  - **R3:**
    - the 6×6 board with the topic label on each row and the point value on each open cell
    - captured cells in their player's colour
    - three player podiums with scores in their colours, and a glow on the active player
    - the question overlay, the line-bonus animation and the scoreboard interludes
  - **Tie-break** scene.
  - **Winner:** confetti, a trophy, and the final standings.
- The dashboard language follows the admin's choice and switches live, including the question text.

---

## 9. Player (`/play`)

- Mobile-first and portrait. Works in iOS Safari and Android Chrome with no install. Dark theme with big, high-contrast buttons.
- A language toggle (hy/en) is always reachable. It covers the UI **and** the question content, and is persisted in localStorage.
- **Screens:**
  - Join: name, avatar emoji, and language.
  - Lobby wait: "You're in, look at the big screen".
  - R1: the answer buttons, then a locked-in state, then the ✓/✗ result.
  - Spectator view for eliminated players.
  - The decipher keypad.
  - R2: topic pick when it's your turn, "You're on!", and a watching view.
  - R3: the cell picker when it's your turn, and a watching view.
  - Tie-break answer buttons.
  - Final: your placement.
- **Extras:**
  - a connection status dot
  - `navigator.vibrate` on key events, where supported
  - **Screen Wake Lock**, only if available: it needs a secure context, so it won't work over plain-http LAN, and the lobby should show a "keep your screen on" tip instead
  - **Reconnect:** a page refresh or a server restart brings the player back to the right screen using their stored token

---

## 10. Internationalisation (decided)

- **Exactly one file:** `apps/client/src/i18n/translations.json`, shaped like this:
  ```json
  {
    "hy": { "common": { "appTitle": "Ամենախելացին", "next": "Հաջորդը", "language": "Լեզու" },
            "player": { "join": "Միանալ", "yourName": "Քո անունը" } },
    "en": { "common": { "appTitle": "The Brainiest", "next": "Next", "language": "Language" },
            "player": { "join": "Join", "yourName": "Your name" } }
  }
  ```
  Group the keys by surface: `common`, `dashboard`, `admin`, `player`, `rounds`, `errors`.
- **react-i18next** gets its resources from that one file. `lng` defaults to `"hy"` and `fallbackLng` is `"hy"`. Use interpolation and plurals, and check that Armenian plural forms render correctly.
- **No literal UI strings in JSX.** Enforce this with an ESLint rule such as `i18next/no-literal-string` for JSX text, plus a **key-parity test** that fails if `hy` and `en` don't have identical key trees.
- **Server errors** are sent as i18n keys plus parameters, never as text.
- **Who controls the language:**
  - The **dashboard** follows the admin's `dashboardLanguage`, which is broadcast by the server and persisted.
  - The **admin** and each **player** have their own toggle, persisted in localStorage.
  - Update `<html lang>` whenever the language changes.
- **Question content** (not in translations.json) renders from the `_hy` or `_en` fields according to the viewer's language.

---

## 11. Audio

- **Only the dashboard plays sound.** Phones and the admin are silent. The admin may get an optional preview-only player in the question editor.
- **Question audio (music questions):**
  - Played on the dashboard when the question appears, honouring `audioStartSec` and `audioEndSec`.
  - The admin controls play, pause, restart and volume, and those commands are synced to the dashboard through the server.
  - If `timerStartsAfterAudio` is on, the answer timer starts when the clip ends.
- **SFX:** join pop, round intro, question appear, tick (last 5 seconds), time's up, reveal, correct, wrong, cell capture, line bonus, and winner fanfare.
  - Implement them as **Web Audio API synthesised placeholders**, so the app works with zero audio files.
  - If `public/sfx/<name>.mp3` exists, use that file instead.
  - Optional looping background music for the lobby and the R2 turns, if files are present.
- The admin has master, music and SFX volume controls and a mute button.

---

## 12. Visual design (dashboard)

- **TV studio, dark and neon (decided):**
  - a deep navy-to-black background with slow animated spotlight beams
  - glassy panels with neon glows
  - big, bold type in Noto Sans Armenian
  - player colours: red `#FF3B3B`, yellow `#FFC93C`, blue `#3BA7FF` and green `#3BFF8A`
- **Motion:**
  - scene transitions
  - score count-ups
  - leaderboard layout reordering
  - cell capture flips
  - QR and lobby tile pop-ins
  - confetti for the winner
- Respect `prefers-reduced-motion` on the admin and the phones.
- Before styling, read the `frontend-design` guidance if it is available to you. The dashboard should feel like a real TV show, not a template.

---

## 13. Seed and demo data

- `npm run seed` adds **demo content** flagged `isDemo`, so it can be deleted with one click:
  - about 8 topics and about 25 R1 MC questions
  - about 8 open questions for each of 6 R2 topics
  - enough R3 questions to fill a 6×6 grid plus spares
  - about 10 tie-breaker MC questions and 5 decipher words
- Everything is in **both hy and en**, simple, and factually safe.
- Add a **"Demo game" preset** with smaller settings (for example 6 R1 questions, 20-second R2 turns, 3 R3 turns each) so the full flow can be tried quickly.

---

## 14. Testing and quality

- **Vitest unit tests** for the shared engine:
  - R1 scoring, re-grading and advancement with ties
  - `resolveTie` in every branch
  - decipher keypad encoding and normalisation
  - R2 marks, undo, and timeout handling
  - R3 line detection (all four directions, edges, and the once-per-game rule), early-finish maths, and cell replacement after a wrong answer
  - state snapshot and restore
  - the hy/en key-parity test
- **`npm run bots -- --url http://localhost:3000 --players 12`:** socket.io-client bots that join, answer R1 questions randomly with random delays, and solve the decipher after a random delay. Use it so one person can play-test the whole game.
- **`npm run check`** runs the typecheck, lint and tests across all workspaces.

---

## 15. Documentation, wiki and setup scripts

Keep the docs current as features land. The last milestone checks every document against the finished app.

### 15.1 `README.md` (root)
Keep it short. Put the details in the wiki.
- What the app is, with one screenshot per surface. Capture these with Playwright if you can; otherwise leave clearly marked placeholders.
- Features.
- Requirements: Git, Node 22+, and Windows 10/11 or a modern Linux.
- **Quick start:** run the setup script for your OS, then the start script.
- Dev commands, repo structure, and links to the wiki and the admin guide.

### 15.2 Wiki (`docs/wiki/`)
- Markdown pages with relative `.md` links, so they work when browsing the repo.
- Start with `Home.md` and `_Sidebar.md`, so I can copy the pages into a GitHub wiki myself later. Don't create a wiki repo and don't push one.
- Pages:
  - `Home`: what's in the wiki
  - `Installation`: Windows and Linux, covering the scripts and the manual steps they perform
  - `Running-a-Game`: the event-day checklist (laptop to projector, Wi-Fi, firewall, which screen goes where, players joining)
  - `Game-Rules`: every round in plain language, usable for explaining the game to contestants
  - `Player-Guide`: a short, printable guide to joining and playing on a phone
  - `Question-Bank-and-Import`: writing bilingual questions, images and music, the CSV/XLSX template, backups
  - `Translations`: how `translations.json` works, adding keys, the parity test
  - `Decipher-Keypad`: how to rebalance the keypad config
  - `Configuration`: `.env` and every setting
  - `Troubleshooting`:
    - phones can't connect, firewall, the wrong LAN IP
    - sound blocked by the browser
    - `better-sqlite3` install errors
    - recovering after a crash
  - `Architecture`: for developers; covers the monorepo layout, state machine, socket events, role-filtered state and persistence
  - `Development`: scripts, tests, bots, and the commit rules from §0

### 15.3 Setup and start scripts (Windows and Linux)
- **Files** in `scripts/setup/`:
  - **Windows:** `setup-windows.ps1`, `setup-windows.bat` (a double-click wrapper that runs the .ps1 with `-ExecutionPolicy Bypass`), and `start-windows.bat`.
  - **Linux:** `setup-linux.sh` and `start-linux.sh`. Commit the executable bit with `git update-index --chmod=+x`.
- **What setup does.** Setup is idempotent and safe to re-run. Every step prints what it is doing. **Always ask before installing anything or using sudo/administrator rights.**
  1. Check for Git and Node 22+. If Node is missing or too old, offer to install the LTS version:
     - **Windows:** `winget install OpenJS.NodeJS.LTS`.
     - **Linux:** the detected package manager (apt, dnf or pacman), or nvm.
  2. Run `npm ci` at the root. If `better-sqlite3` fails to build, detect that and print the fix:
     - **Linux:** `build-essential` / `python3`.
     - **Windows:** Visual Studio Build Tools with "Desktop development with C++".
  3. Create `.env` from `.env.example` if it is missing. Prompt for the admin PIN and the port (default 3000).
  4. Run the database migrations. Ask whether to load the demo content.
  5. Build for production.
  6. Open the port to the local network:
     - **Windows:** `New-NetFirewallRule` on the Private profile, after asking and then elevating.
     - **Linux:** `ufw` or `firewalld`, if one is active.
  7. Run `git config core.hooksPath .githooks`.
  8. Print the LAN URLs for `/`, `/admin` and `/play`, and how to start the app.
- **Flags:**
  - `-Yes` / `--yes`: non-interactive, accepts the defaults
  - `-NoSeed` / `--no-seed`: skip the demo content
  - `-Dev` / `--dev`: skip the production build
- **Start scripts** run the production server and print the LAN URLs. `--open` opens the dashboard in the default browser.
- **Checks:**
  - Run `shellcheck` on the `.sh` files.
  - If `pwsh` is available, parse the `.ps1` files to catch syntax errors.
  - Add a `.gitattributes` that keeps `.sh` files and `.githooks/*` as LF and `.bat` files as CRLF.

### 15.4 Admin guide
- **Files:** `docs/ADMIN_GUIDE.md` (English) and `docs/ADMIN_GUIDE.hy.md` (Armenian), with the same content in both. Link them from the README and the wiki.
- **Audience:** written for a non-technical host or operator.
- **Contents:**
  - **The screens:** the three screens and which device each one goes on.
  - **Before the event:**
    - topics and questions, including music and image questions
    - importing a spreadsheet
    - decipher words
    - building the final grid
    - settings
    - making a backup
  - **Starting a game:** the new-game wizard and the lobby.
  - **Each round, step by step:** what the host says, what to press, and what players and the audience see.
  - **The Live control panel:** every button, the keyboard shortcuts, and tablet tips.
  - **Fixing problems mid-game:**
    - undo, score corrections and re-grading a question
    - a player who disconnects or leaves
    - ties
    - the server or laptop restarting
    - sound not playing
    - switching the dashboard language
  - **After the game:** results history and exporting a backup.
- End with a one-page printable **cheat sheet** in both languages (`docs/ADMIN_CHEATSHEET.md` and `docs/ADMIN_CHEATSHEET.hy.md`). It covers the round flow, the primary button sequence and the keyboard shortcuts.

## 16. Milestones

1. **Foundation:**
   - `git init` at the root
   - before the first commit: `CLAUDE.md`, `.claude/settings.json`, `.githooks/commit-msg` (activated) and `.gitattributes`, as in §0 and §15.3
   - the monorepo in that single repo, TypeScript, ESLint, Tailwind v4 and shadcn
   - a skeleton `README.md`
   - fonts bundled, routes in place
   - i18n with the single translations.json and the parity test
   - Socket.IO roles, admin PIN, LAN URL printing
   - lobby with QR code, player join and reconnect
2. **Content:** SQLite schema and migrations; CRUD for topics, questions and decipher words; media uploads; the admin bank UI with hy/en side by side; import/export (zip backup, CSV/XLSX with dry run).
3. **Engine:** the pure state machine in `shared`, the server orchestrator, timers with clock sync, persistence and restore, role-filtered state.
4. **Round 1** end to end on all three surfaces, plus **TIEBREAK**.
5. **Decipherer.**
6. **Round 2.**
7. **Round 3:** the grid builder and live play.
8. **Audio and polish:** question audio sync, SFX, animations, winner scene, holding screen.
9. **Seed data and bots.**
10. **Docs and setup** (§15):
    - the final README, the full wiki, the admin guide and the cheat sheet in English and Armenian
    - the Windows and Linux setup and start scripts
    - checking every document against the finished app
    - the `Running-a-Game` wiki page includes the **event-day checklist**:
      - connect the laptop to the projector, open `/` in full screen (F11) and click to enable sound
      - open `/admin` on the tablet
      - make sure everyone is on the same Wi-Fi and the firewall allows the port
      - have players scan the QR code
      - export a backup afterwards

## 17. Acceptance checklist
- [ ] 12 phones can join over the LAN by QR code and survive a page refresh. A server restart resumes the game with timers paused.
- [ ] A full game runs from start to finish: R1 → Decipher → R2 → R3 → Winner, with tie-breaks triggering correctly.
- [ ] Players and the dashboard never receive correct answers before the reveal (check the socket payloads).
- [ ] Switching the dashboard language from the admin changes the dashboard UI **and** the question text live. Players and the admin switch independently.
- [ ] translations.json is the only source of UI strings, and both languages have identical keys.
- [ ] Music questions play on the dashboard only, under admin control.
- [ ] Admin live control is fully usable on a tablet and has keyboard shortcuts on a laptop.
- [ ] Everything works with the internet disconnected.
- [ ] `git log` shows no Claude co-author or session lines, and no commit message is longer than 25 words. Nothing has been pushed, and no remote has been added.
- [ ] The commit-msg hook strips attribution lines and rejects a message of more than 25 words (test it).
- [ ] On a fresh Windows machine and a fresh Linux machine, the setup script followed by the start script gets the game running. Re-running setup is harmless.
- [ ] The README, the wiki pages and the admin guide and cheat sheet (EN + HY) exist and match the finished app.

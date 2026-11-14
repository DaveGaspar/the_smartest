# Host Guide — Ամենախելացին · The Brainiest

This guide is for the person running the show. You don't need any technical knowledge: everything is
done in the **admin screen** with buttons. A one-page summary is in the
[cheat sheet](ADMIN_CHEATSHEET.md). *(Հայերեն տարբերակ՝ [ADMIN_GUIDE.hy.md](ADMIN_GUIDE.hy.md))*

---

## 1. The three screens

| Screen | Address | Where it goes |
|---|---|---|
| **Dashboard** | `http://<laptop-address>:3000/` | On the projector or TV, full screen (F11). Read-only: nobody touches it. |
| **Admin** | `http://<laptop-address>:3000/admin` | Your tablet or laptop. You log in with the PIN. |
| **Player** | `http://<laptop-address>:3000/play` | Each contestant's phone. They scan the QR code on the dashboard. |

The laptop's address is printed when the game server starts (for example `192.168.1.23`). On the
laptop itself you can also use `localhost`.

The admin has its own language switch (top right). It only changes *your* screen. The **dashboard
language** is a separate switch in the Live control toolbar.

---

## 2. Before the event

### Topics and questions

Open **Question bank** and **Topics** in the admin menu.

- Every question needs **both languages**: the editor shows Armenian and English side by side.
- **Multiple choice** questions have four options; click the letter next to the right one. They are
  used in **Round 1** and the **tie-break**.
- **Open** questions have a written answer. They are used in **Round 2** and the **final**.
- Tick the **rounds** a question can be used in, and pick a **topic** (required for rounds 2 and 3).
- **Points** (1, 2 or 3) are used by the final grid. Each topic used in the final needs questions
  of all three values, ideally at least three of each.
- The **host note** is only shown to you (e.g. "also accept *Paylatsu*").
- Round 2 eats questions fast: aim for 25 or more per topic.

**Image questions:** in the editor, *Image → Upload* (up to 5 MB). The picture appears on the
dashboard and on phones.

**Music questions:** *Audio → Upload* (up to 20 MB). Use **Start / End** to play only part of the
clip (*Current position* copies the preview player's position). Tick **Start the timer after the
audio** if players should only start answering when the clip ends. Music plays **only on the
dashboard**; you control it from Live control.

The bank table has search and filters (topic, round, kind, media, usage, demo). Each question
counts how often it has been used, and new games prefer unused questions.

### Importing a spreadsheet

**Import & backup → Import questions**:

1. Download the **XLSX template** and fill in one question per row (the first rows are examples).
2. For pictures or music, put the files in a **zip** and write each file name in the `image_file` /
   `audio_file` column.
3. Choose the sheet (and the zip), click **Check**. You'll see every row with its problems.
4. Click **Import N valid rows**. Fix the rows with errors and import them again.

Topics are matched by their Armenian name and created if they don't exist.

### Decipher words

**Decipher words**: add a word in both languages, with an optional hint. The page shows the digit code
as you type and refuses letters that aren't on the keypad. The ligature **և** isn't allowed: write
**ԵՎ** (e.g. ԵՐԵՎԱՆ).

### Settings

**Settings** holds the defaults for new games: title, Wi‑Fi hint shown in the lobby, number of players
and questions, timers, how many go through each round, final grid options. **Demo game preset** makes
a short game for practice. Settings are copied into a game when it's created, so changes don't
affect a game in progress. Change the **Host PIN** here too.

### Backups

**Import & backup → Export backup** downloads a zip with all questions, media, settings and history.
Make one before and after every event. **Restore from backup** replaces everything with the zip's
content (not allowed during a game).

---

## 3. Starting a game

In **Live control**, with no game running, you have two choices:

- **Quick game with automatic setup** — uses your settings and picks the questions, topics, grid and
  decipher word for you. Good for practice.
- **New game** — the wizard, six steps:
  1. **Settings** for this game (*Demo game preset* and *Restore defaults* buttons).
  2. **Round 1 questions** — the least-used ones are drawn. Reorder (↑ ↓), **Swap** one for another,
     remove, add, or **Draw again**. A warning shows if there aren't enough.
  3. **Decipher word** — pick one, take a **Random** unused one, or play without (the round 1 ranking
     then sets the order).
  4. **Round 2 topics** — pick the topics for each circle. Each shows how many questions it has;
     *Few questions* warns when a topic is short.
  5. **Final grid** — choose a topic for each row and press **Fill the grid**. Each row gets two
     1-point, two 2-point and two 3-point cells in random positions. **Shuffle points** rearranges them.
     Click a cell to **swap its question** or **swap places** with another cell in the row. Red cells
     have no question: add more questions for that topic and points, or choose another topic.
  6. **Lobby** — check the summary, choose the **dashboard language**, and press **Open the lobby**.

### The lobby

The dashboard shows a big QR code, the address and the Wi‑Fi hint. Player tiles pop in as people join.
In Live control you see the players (rename ✎ or kick them) and the join address. If the laptop has
several network addresses, choose the right one under **IP address in the QR code**.

When everyone is in, press **Start the game**. Nobody can join after that.

---

## 4. Running each round

The big button at the bottom of Live control always shows the next step. Press it, wait for the
screen, talk, press it again.

### Round 1 — The Qualifier

| You press | The audience sees | Players see | You say |
|---|---|---|---|
| **Start the game** | Round 1 intro card | "Look at the big screen" | Explain: four answers, one tap, 1 point each, top 6 go through |
| **First question** | Question, four coloured options, countdown, who has answered | Four big answer buttons | Read the question |
| *(wait)* | Tiles light up as people lock in | "Answer locked in" | — |
| **Reveal answer** | The right answer lights up, bars show how many picked each | ✓ or ✗ and their score | Comment on the answer |
| **Next question** … | | | Repeat |
| **Show leaderboard** (after the last) | Animated ranking, tied players marked | Their place | |
| **Reveal who goes through** | Qualifiers marked, others greyed out | "You're through" / "You're out" | Congratulate |

The timer closes the answers on its own (or when everyone has answered); the reveal is always yours.
Your screen shows the right answer in green, the host note, who answered what, and a preview of the
next question.

**Ties:** if players are level at the cut-off, the button says **Start tie-break** (see below). Before
revealing, you can also change who goes through by hand with the **Through / Out** buttons in the
results list (**Back to automatic** undoes that).

### The Decipherer

| You press | The audience sees | Players see |
|---|---|---|
| **Go to the Decipherer** | Intro card | "Get ready" |
| **Start the Decipherer** | The digit code, empty letter boxes, the keypad legend, the hint, the timer | A letter keypad grouped by digit |
| *(wait)* | Names appear in the order they solve it | "Solved! You're number 1" |
| **Show results** | The word and the final order | |

The puzzle uses the dashboard's language at the moment you start. Your screen shows the word, the code
and everyone's attempts. **Skip the Decipherer** uses the round 1 ranking for the order instead.

Say: *"Each digit stands for one of the letters next to it. The fastest picks first in the next round
and plays first in the final."*

### Round 2 — Topic Round

For each player, in Decipherer order:

1. **Topic pick** — the dashboard shows the topic board; the player picks on their phone. If their
   phone is gone, tap a topic yourself (*Pick for …*). The button shows *Waiting for a topic pick*.
2. **Start** — the 60-second timer begins. The player answers **out loud**.
3. For each answer press **✓ Correct (+1)**, **✗ Wrong** or **⏭ Pass**. The next question appears
   immediately on your screen (with the answer and host note). On a laptop use the keys:
   **→ or J** correct, **← or K** wrong, **↓ or L** pass.
4. When time runs out during an answer you get 5 seconds: **Was the last answer correct?** —
   **Yes, correct** / **No**. If you don't answer, it doesn't count.
5. **Next player** (or **End turn** to stop early).

Made a mistake? **Undo last mark** brings the question back (or reopens the final judgement).

After the last turn: **Show leaderboard** → (tie-break if needed) → **Reveal who goes through** → the top 3 reach the final.

### Round 3 — The Final

Finalists get colours in Decipherer order: **red, yellow, blue**.

1. **Start the final** — the 6×6 board appears. The button shows *Waiting for a cell pick*.
2. The active player taps a cell on their phone (or you tap it on your grid).
3. The question zooms in on the dashboard; your screen shows the answer. The player answers out loud.
4. Press **Correct** (the cell turns their colour and they get its points) or **Wrong** (no points;
   the cell gets a fresh question).
5. **Next turn**. After every three turns each, **Show scores** shows a scoreboard.

The first player to own **five in a row** (across, down or diagonally) gets the **+5 line bonus**,
once per game. **Undo last mark** reverses the last result.

When nobody can catch the leader any more, a yellow bar offers **End game: winner decided** — use it
if you want to finish early. Otherwise play continues until all turns are used or the board is full.

**Show leaderboard** → **Reveal the winner**: trophy, confetti, final standings. Phones show each
player's place.

### Tie-break

When players are level at a cut-off:

1. **Start tie-break** — the dashboard shows who is tied and how many places are at stake.
2. **Tie-break question** — only the tied players get answer buttons.
3. **Reveal answer** — the right players go through or stay in, according to the sudden-death rules
   (see [Game Rules](https://github.com/DaveGaspar/the_smartest/wiki/Game-Rules#tie-break--sudden-death)).
4. Repeat until decided, then **Back to results**.

After five questions without a result, the next one goes to the fastest correct answer. If you run
out of tie-break questions, or want to decide yourself, use **Decide manually** and tick the winners.

---

## 5. The Live control panel

**Header:** the current phase, question number, **Dashboard connected** (if it says *not connected*,
check the projector laptop), **Online: 11/12** (players with a working connection), and the
**timer** with **Pause** / **Resume** and **+10 s**. If a music question waits for its clip, the
timer shows **Start timer** so you can start it yourself.

**Main area:** the current question with the **correct answer in green**, the host note, music controls
(play, pause, restart), and the next question preview.

**Scores (right):** every player with their score for the round (tabs for round 1/2/3). **−** and **+**
change a score by one; tap the number to **set** it exactly.

**Toolbar (bottom):**

| Button | What it does |
|---|---|
| **Հայերեն / English** | Dashboard language — switches the big screen immediately, including the question |
| **QR on screen** | Shows the join QR code in a corner of the dashboard (for latecomers to the Wi‑Fi; joining is still lobby-only) |
| **Holding screen** | Covers the dashboard with the title card (breaks, technical problems) |
| **Leaderboard on screen** | Shows the current round's scores over the dashboard |
| **Sound** | Mute, master volume, music volume, effects volume |
| **Skip question** | Skips the current question (round 1: not scored; round 2/3: a new question) |
| **End round early** | Jumps to the round's results (asks first) |
| **Abort game** | Stops the game for good (asks first) |

**Primary button:** always at the bottom, always the next step. It's disabled while the game is waiting
for a player (topic or cell pick).

**Keyboard (laptop):** round 2 marks with **→/J**, **←/K**, **↓/L**.

**Tablet tips:** use landscape for the most space; the scores move below the question in portrait.
All buttons are finger-sized. Keep the tablet charged and its screen from locking. If the page is
closed, open `/admin` again: you stay logged in and see the game as it is.

---

## 6. Fixing problems during the game

| Problem | What to do |
|---|---|
| Wrong ✓/✗ in round 2 or the final | **Undo last mark** |
| A score is wrong | Scores panel: **−**/**+**, or tap the number and set it |
| The answer key of a round 1 question was wrong | During its reveal or the results, tap the correct option on your screen and confirm. Everyone's scores are recalculated, and the question bank is corrected too |
| Someone should (not) go through | In the results, toggle **Through / Out** before revealing. Later: **Players → Eliminate / Put back in the game** |
| A player's phone disconnects | They reopen the page and come back where they were. The header shows how many are online, and a red dot in the scores marks who is offline. In round 2 and the final you can pick for them |
| A player leaves | Leave them (their score stays) or **Kick** them in **Players** |
| Rename a player | **Players → Rename** (✎) |
| A tie | **Start tie-break**, or **Decide manually** |
| A bad question appears | **Skip question** |
| The server or laptop restarted | Start it again. The game comes back exactly where it was, with the timer paused: press **Resume**. Reload the dashboard and click it once for sound |
| No sound | Click the dashboard once (browsers need a click after every reload). Check **Sound** (mute/volume) and the laptop's output device |
| Wrong language on the big screen | Toolbar: **Հայերեն / English** |
| Need a pause | **Pause** the timer and/or turn on the **Holding screen** |

---

## 7. After the game

- **History** keeps every finished or aborted game with the final standings and round scores.
- **Export a backup** (Import & backup).
- **Close game** (Live control) returns the dashboard to the title card, ready for the next game.

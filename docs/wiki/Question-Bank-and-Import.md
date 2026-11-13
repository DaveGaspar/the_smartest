# Question Bank and Import

Everything here is in **Admin**: *Question bank*, *Topics*, *Decipher words* and *Import & backup*.

## Writing bilingual questions

Every text needs **both Armenian and English**: question, options, answer, topic name and decipher
word. The editor shows the two languages side by side and won't save until both are filled in.
Host notes are optional.

| Kind | Used in | What you fill in |
|---|---|---|
| **Multiple choice** | Round 1, tie-break (must be MC); also allowed in rounds 2 and 3 | Four options in each language and the correct letter |
| **Open** | Rounds 2 and 3 | The answer in each language |

- **Rounds** (tick one or more): *Round 1*, *Round 2*, *Round 3*, *Tie-break*.
- **Topic** is required for rounds 2 and 3: round 2 draws questions by topic, and each row of the
  final grid is a topic.
- **Points** (1–3) only matter in round 3. The final grid needs questions of all three values in
  every row topic: each row has two 1-point, two 2-point and two 3-point cells, plus spares that
  replace a cell's question after a wrong answer. Aim for at least **3 per value per topic**.
- **Host note** appears only on the admin screen, e.g. "also accept …".
- Round 2 needs plenty of questions per topic (a fast player answers 15–20 in a minute). The new-game
  wizard warns when a topic has fewer than 25 unused questions.

Tips: keep questions short enough to read from the back of the room; avoid answers that depend on
spelling; make sure the four options are the same length in both languages.

### Usage tracking

Each question counts how many times it has been shown. New games prefer the least-used questions,
so repeated events don't repeat questions. *Reset usage counts* starts over.

### Demo content

`npm run seed` (or the setup script) adds demo topics, questions and decipher words, all marked
**Demo**. *Delete all demo content* removes them in one click, along with demo topics that no other
question uses.

## Images and music

- **Images:** PNG, JPEG, WebP, GIF or SVG, up to **5 MB**. Shown on the dashboard and phones.
- **Audio (music questions):** MP3, OGG, WAV, M4A/AAC, WebM or FLAC, up to **20 MB**.
  - Audio plays **only on the dashboard**, never on phones. The host controls play/pause/restart.
  - **Start / End (s)** trims the clip. *Current position* copies the preview player's position.
  - **Start the timer after the audio**: the answer timer waits until the clip ends.

Files are stored in `apps/server/data/uploads/` under random names. Unused files are deleted
automatically when questions change.

## Decipher words

A word plus an optional hint, in both languages. Words are stored in capitals. The editor shows the
digit code live and rejects letters that aren't on the keypad (spaces, digits and the ligature
**և** — write **ԵՎ** instead). See [Decipher Keypad](Decipher-Keypad.md).

## Spreadsheet import (CSV or XLSX)

1. *Import & backup* → download the **XLSX template** (or CSV).
2. Fill in one question per row. The template has two example rows.
3. Choose the sheet and, optionally, a **zip of media files**. Click **Check**: this is a dry run
   that lists every row with its problems.
4. Click **Import N valid rows**. Rows with errors are skipped; fix them and import those again.

| Column | Meaning |
|---|---|
| `kind` | `mc` or `open` |
| `rounds` | One or more of `r1`, `r2`, `r3`, `tiebreak`, separated by `\|` (e.g. `r1\|tiebreak`) |
| `topic_hy`, `topic_en` | Topic names. Matched by `topic_hy`; a missing topic is created |
| `points` | 1–3 (round 3); default 1 |
| `text_hy`, `text_en` | Question text |
| `option1_hy` … `option4_hy`, `option1_en` … `option4_en` | Options (multiple choice) |
| `correct` | 1–4, the correct option (multiple choice) |
| `answer_hy`, `answer_en` | Answer (open questions) |
| `host_note_hy`, `host_note_en` | Optional notes for the host |
| `image_file`, `audio_file` | File names inside the media zip (or files already uploaded) |
| `audio_start`, `audio_end` | Trim in seconds (optional) |
| `timer_after_audio` | `yes`/`1`/`true` to start the timer when the clip ends |

A media file that isn't found is a warning, not an error: the question is imported without it and
you can attach the file later in the editor. Save CSV files as **UTF‑8** (the template already is)
so Armenian text survives.

## Backups

- **Export backup** downloads a `.zip` with `data.json` (questions, topics, decipher words,
  settings, game history) and `uploads/` (all media).
- **Restore from backup** replaces **all** content with the zip's content. It isn't allowed while a
  game is running. The admin PIN isn't included in backups, so it stays as it is.

Make a backup before and after every event, and before updating the software.

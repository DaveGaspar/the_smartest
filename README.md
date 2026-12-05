# Ամենախելացին · The Brainiest

A live quiz game show in the style of *Britain's Brainiest Kid* / *«Самый умный»*, in Armenian and
English. One laptop runs everything and drives a projector; contestants play on their phones over the
same Wi‑Fi. It works **fully offline**.

| Dashboard (projector) | Admin (host, laptop or tablet) | Player (phone) |
|---|---|---|
| ![Dashboard](docs/screenshots/dashboard-question.jpg) | ![Admin live control](docs/screenshots/admin-live.jpg) | ![Player](docs/screenshots/player-question.jpg) |
| `http://<laptop-IP>:3000/` | `http://<laptop-IP>:3000/admin` | `http://<laptop-IP>:3000/play` — scan the QR code |

![Lobby with QR code](docs/screenshots/dashboard-lobby.jpg)

## Features

- **Four stages:** a multiple-choice qualifier on phones, the *Decipherer* keypad puzzle, a 60-second
  topic speed round answered out loud, and a 6×6 final grid with a five-in-a-row bonus. Sudden-death
  tie-breaks are built in.
- **Bilingual throughout:** every question has Armenian and English text. The dashboard, the admin
  and each phone choose their language independently, and switching updates the screen live.
- **Host control:** one context-aware *Next* button, pause/resume/+10 s, undo, score corrections,
  re-grading, manual advancement, keyboard shortcuts on a laptop, large touch targets on a tablet.
- **TV-show dashboard:** 1920×1080 stage scaled to any screen, animated scenes, synthesised sound
  effects (replaceable with your own MP3s), music questions with trimmed clips, confetti for the winner.
- **Phones:** join by QR code, no app to install, reconnect after a refresh, spectator view after
  elimination.
- **Question bank:** bilingual editor with images and audio, CSV/XLSX import with a dry run, zip
  backups for moving between laptops, demo content to get started.
- **Reliable:** the server is authoritative, never sends answers early, and saves every action;
  after a restart the game resumes where it was with timers paused.

## Requirements

- Windows 10/11 or a modern Linux
- [Node.js](https://nodejs.org) 22 or newer (the setup scripts can install it)
- Git (optional, for updates)

## Quick start

**Windows:** double-click `scripts\setup\setup-windows.bat`, then `scripts\setup\start-windows.bat`.

**Linux:**

```bash
./scripts/setup/setup-linux.sh
```

```bash
./scripts/setup/start-linux.sh --open
```

The server prints the dashboard, admin and player URLs. The default admin PIN is `1234` — change it
during setup or in Admin → Settings. Then follow the [event-day checklist](https://github.com/DaveGaspar/the_smartest/wiki/Running-a-Game).

The setup scripts offer to install `cloudflared`. With it, the start scripts also open a free Cloudflare tunnel and print a link for
players on other networks (see [Players on other networks](https://github.com/DaveGaspar/the_smartest/wiki/Running-a-Game#players-on-other-networks)).
Pass `--no-tunnel` to skip it.

## Development

```bash
npm install
npm run db:migrate
npm run seed
npm run dev
```

| Command | What it does |
|---|---|
| `npm run dev` | API server (tsx watch, port 3000) and Vite (port 5173), both reachable from the LAN |
| `npm run build` then `npm start` | Production: everything on one port (default 3000) |
| `npm run check` | Typecheck, lint and tests in every workspace |
| `npm run seed` | Add demo topics, questions and decipher words |
| `npm run bots -- --url http://localhost:3000 --players 12` | Simulated players for play-testing |
| `npm run screenshots -- --url http://localhost:3000` | Refresh the screenshots above |

## Repository layout

```
apps/client      React app: dashboard (/), admin (/admin), player (/play)
apps/server      Express + Socket.IO server, SQLite storage (data in apps/server/data/)
packages/shared  Types, socket contracts, zod schemas and the pure game engine
scripts/         Setup and start scripts, bots, screenshots
docs/            Admin guide, cheat sheet, specification, screenshots
```

## Documentation

- **[Wiki](https://github.com/DaveGaspar/the_smartest/wiki):** installation, running a game, game rules, player guide, question
  bank and import, configuration, troubleshooting, architecture, development, translations, keypad.
- **Admin guide:** [English](docs/ADMIN_GUIDE.md) · [Հայերեն](docs/ADMIN_GUIDE.hy.md)
- **Cheat sheet:** [English](docs/ADMIN_CHEATSHEET.md) · [Հայերեն](docs/ADMIN_CHEATSHEET.hy.md)

Contribution and commit rules (including for AI assistants) are in [CLAUDE.md](CLAUDE.md) and
[Development](https://github.com/DaveGaspar/the_smartest/wiki/Development#commit-rules).

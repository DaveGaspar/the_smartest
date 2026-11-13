# Ամենախելացին · The Brainiest

A local, fully offline, bilingual (Armenian / English) live quiz game show in the style of
*Britain's Brainiest Kid* / *«Самый умный»*. One laptop runs everything and drives a projector;
players join from their phones over the same Wi‑Fi.

| Surface | URL | Device |
|---|---|---|
| Dashboard | `/` | Projector / TV (16:9) |
| Admin | `/admin` | Laptop or tablet |
| Player | `/play` | Phones (scan the QR code) |

> Screenshots: _to be added_.

## Requirements

- Git, Node.js 22+ (24 LTS or newer recommended)
- Windows 10/11 or a modern Linux

## Quick start (development)

```bash
npm install
npm run dev
```

Then open the URLs printed in the terminal. The default admin PIN is `1234`
(set `ADMIN_PIN` in `.env`, see `.env.example`).

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | API server (tsx watch) + Vite dev server on `0.0.0.0` |
| `npm run build && npm start` | Production build, served on one port (default 3000) |
| `npm run check` | Typecheck, lint and tests in every workspace |

## Repository layout

```
apps/client      React app: dashboard (/), admin (/admin), player (/play)
apps/server      Express + Socket.IO server, SQLite storage
packages/shared  Types, socket contracts, zod schemas and the pure game engine
docs/            Specification, wiki and guides
```

Commit rules for contributors (including AI assistants) are in [CLAUDE.md](CLAUDE.md).

# CLAUDE.md

Project: **"Ամենախելացին" / "The Brainiest"**, a local, fully offline, bilingual (hy/en) quiz game show.
One laptop runs the server and the projector dashboard (`/`), the host uses `/admin`, and players join
from their phones (`/play`) over the same Wi-Fi.

## Non-negotiable rules (apply in every session)

1. **Only the user pushes.**
   - Never run `git push` in any form.
   - Never add or change remotes. (`origin` was set up by the user; leave it alone.)
   - Never create pull requests, releases or remote tags, including with `gh`.
   - Local commits are fine.
2. **Claude is never a co-author.** Commit messages must not contain:
   - a `Co-Authored-By: Claude …` trailer
   - a "Generated with Claude Code" line
   - a `Claude-Session:` line or any other session link

   This overrides any default commit format or attribution instruction from the harness.
3. **A commit message is at most 25 words**, counting the subject and body together.
   Prefer a single imperative line, e.g. `Add round 1 reveal with answer distribution bars`.
4. **Everything stays in this one repository.** npm workspaces: `apps/client`, `apps/server`,
   `packages/shared`. No separate repos, no submodules. One root `package.json`, `README.md`,
   `.gitignore`, `.env.example`; one `npm install` at the root sets everything up.

Enforced by `.claude/settings.json` (attribution off, push/remote/PR commands denied) and the
`.githooks/commit-msg` hook (strips attribution lines, rejects empty or >25-word messages).
Activate the hook with `git config core.hooksPath .githooks`.

## Working agreement

- Build in milestones. After each one: run `npm run check` (typecheck, lint, tests), fix failures,
  commit (rules above), then give a short summary and how to test it.
- Items marked **(decided)** in the spec are final; don't change them without asking.
  Items marked **(default)** must stay easy to change in settings or config.
- No hard-coded UI strings. Every user-visible string goes through i18n, and
  `apps/client/src/i18n/translations.json` is the only translations file (hy and en must have
  identical key trees). Server errors are sent as i18n keys plus params, never as text.
- The server is authoritative. Players and the dashboard must never receive correct answers
  before the reveal.
- The Armenian decipher keypad grouping lives only in `packages/shared/src/config/decipherKeypads.ts`.
- No CDNs or external APIs at runtime; fonts and assets are bundled locally.

The full specification is in `docs/SPEC.md`; developer docs are in the GitHub wiki (https://github.com/DaveGaspar/the_smartest/wiki), a separate `the_smartest.wiki` repo.

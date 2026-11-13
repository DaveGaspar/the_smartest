# Installation

You need **Windows 10/11** or a modern **Linux**, **Node.js 22 or newer** (the scripts can install it),
and optionally **Git** (only for getting updates). After setup, everything works without internet.

## Windows

1. Get the project folder onto the laptop (download the zip and unpack it, or `git clone`).
2. Double-click **`scripts\setup\setup-windows.bat`**.
3. Answer the questions. Press Enter to accept the default shown in brackets.
4. Start the game with **`scripts\setup\start-windows.bat`** (`start-windows.bat --open` also opens the dashboard).

You can also run the PowerShell script directly:

```powershell
powershell -ExecutionPolicy Bypass -File scripts\setup\setup-windows.ps1 -Yes
```

## Linux

```bash
./scripts/setup/setup-linux.sh
```

```bash
./scripts/setup/start-linux.sh --open
```

## Script options

| Windows | Linux | Effect |
|---|---|---|
| `-Yes` | `--yes` | Non-interactive: accepts every default (PIN `1234`, port `3000`, demo content yes, firewall yes) |
| `-NoSeed` | `--no-seed` | Doesn't load the demo content |
| `-Dev` | `--dev` | Skips the production build (for development with `npm run dev`) |

Setup is safe to re-run: it keeps an existing `.env`, doesn't duplicate demo content and doesn't add
the firewall rule twice. It always asks before installing anything or using administrator/sudo rights.

## What setup does (and how to do it by hand)

| Step | Script does | Manual equivalent |
|---|---|---|
| 1. Node.js | Checks Git and Node 22+. If Node is missing or old, offers to install the LTS: `winget install OpenJS.NodeJS.LTS` on Windows; nvm (recommended, no sudo), pacman, dnf or apt on Linux | Install Node.js 22+ from <https://nodejs.org> |
| 2. Dependencies | `npm ci`, then checks that the SQLite module loads. If it doesn't, prints the fix (see [Troubleshooting](Troubleshooting.md#better-sqlite3-install-errors)) | `npm ci` |
| 3. `.env` | Copies `.env.example` to `.env` and asks for the admin PIN and port | Copy `.env.example` to `.env` and edit it |
| 4. Database | Runs the migrations, then asks whether to load the demo content | `npm run db:migrate` then `npm run seed` |
| 5. Build | Production build (skipped with `-Dev` / `--dev`) | `npm run build` |
| 6. Firewall | Windows: adds an inbound rule for the port on the **Private** profile (asks, then shows an administrator prompt). Linux: `ufw allow` or `firewall-cmd --add-port` if one of them is active | See [Troubleshooting](Troubleshooting.md#phones-cant-connect) |
| 7. Git hooks | `git config core.hooksPath .githooks` | Same command |
| 8. URLs | Prints the dashboard, admin and player URLs for every LAN address | — |

Then start the server with the start script, or by hand:

```bash
npm start
```

The server listens on all network interfaces and prints the URLs, for example
`Players: http://192.168.1.23:3000/play`.

## Updating

```bash
git pull
```

Then run the setup script again (it reinstalls dependencies, migrates the database and rebuilds).
Your questions, settings and media in `apps/server/data/` are kept. Make a backup first anyway
(Admin → Import & backup → Export backup).

## Moving to another laptop

Export a backup on the old laptop (Admin → Import & backup), install on the new one, then restore the
backup there. The zip contains all questions, topics, decipher words, settings, media and the game
history. It doesn't contain the admin PIN.

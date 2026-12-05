#!/usr/bin/env bash
# Setup for Linux. Safe to re-run. Asks before installing anything or using sudo.
#   ./setup-linux.sh [--yes] [--no-seed] [--dev]
#   --yes      non-interactive, accept the defaults
#   --no-seed  skip the demo content
#   --dev      skip the production build
set -euo pipefail

YES=0
SEED=1
DEV=0
for arg in "$@"; do
  case "$arg" in
    --yes|-y) YES=1 ;;
    --no-seed) SEED=0 ;;
    --dev) DEV=1 ;;
    *) echo "Unknown option: $arg" >&2; exit 2 ;;
  esac
done

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
cd "$ROOT"

step() { printf '\n\033[36m==> %s\033[0m\n' "$1"; }
info() { printf '    %s\n' "$1"; }
warn() { printf '    \033[33m%s\033[0m\n' "$1"; }
die() { printf '\n\033[31mError: %s\033[0m\n' "$1" >&2; exit 1; }
ask() { # ask "question" default(y|n)
  local def="${2:-y}" a
  if [ "$YES" = 1 ]; then [ "$def" = y ]; return; fi
  read -r -p "    $1 [$([ "$def" = y ] && echo Y/n || echo y/N)] " a || true
  a="${a:-$def}"
  [[ "$a" =~ ^[Yy] ]]
}
prompt() { # prompt "question" default
  local a
  if [ "$YES" = 1 ]; then echo "$2"; return; fi
  read -r -p "    $1 [$2] " a || true
  echo "${a:-$2}"
}
node_major() { command -v node >/dev/null 2>&1 && node -v | sed -E 's/^v([0-9]+).*/\1/' || echo 0; }

# 1. Git and Node 22+ ---------------------------------------------------------------------
step 'Checking Git and Node.js'
if command -v git >/dev/null 2>&1; then info "$(git --version)"; else warn 'Git not found (only needed for updates).'; fi

if [ "$(node_major)" -ge 22 ]; then
  info "Node.js $(node -v) found."
else
  if [ "$(node_major)" -gt 0 ]; then warn "Node.js $(node -v) is too old (22 or newer is needed)."; else warn 'Node.js not found.'; fi
  if ask 'Install Node.js LTS with nvm (no sudo, recommended)?' y; then
    curl -fsSL https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.3/install.sh | bash
    export NVM_DIR="$HOME/.nvm"
    # shellcheck source=/dev/null
    . "$NVM_DIR/nvm.sh"
    nvm install --lts
    nvm use --lts
  elif command -v pacman >/dev/null 2>&1 && ask 'Install Node.js with pacman (sudo)?' n; then
    sudo pacman -S --needed nodejs npm
  elif command -v dnf >/dev/null 2>&1 && ask 'Install Node.js with dnf (sudo)?' n; then
    sudo dnf install -y nodejs npm
  elif command -v apt-get >/dev/null 2>&1 && ask 'Install Node.js with apt (sudo; the distribution version may be too old)?' n; then
    sudo apt-get update && sudo apt-get install -y nodejs npm
  fi
  [ "$(node_major)" -ge 22 ] || die 'Node.js 22+ is required. Install it (https://nodejs.org or nvm) and run this script again.'
  info "Node.js $(node -v) ready."
fi

# 2. Dependencies -------------------------------------------------------------------------
step 'Installing dependencies (npm ci)'
npm ci
if ! node -e "new (require('better-sqlite3'))(':memory:').close()" >/dev/null 2>&1; then
  warn 'The SQLite module (better-sqlite3) could not be loaded.'
  warn 'Fix: install the build tools, then rebuild it:'
  warn '  Debian/Ubuntu: sudo apt install build-essential python3'
  warn '  Fedora:        sudo dnf install gcc-c++ make python3'
  warn '  Arch:          sudo pacman -S base-devel python'
  warn '  then:          npm rebuild better-sqlite3   (and run this script again)'
  die 'better-sqlite3 is not usable.'
fi
info 'SQLite module OK.'

# 3. .env ---------------------------------------------------------------------------------
step 'Configuring .env'
if [ -f .env ]; then
  info '.env already exists; keeping it.'
else
  pin="$(prompt 'Admin PIN (4-12 digits)' 1234)"
  until [[ "$pin" =~ ^[0-9]{4,12}$ ]]; do pin="$(prompt 'The PIN must be 4-12 digits. Admin PIN' 1234)"; done
  port="$(prompt 'Port' 3000)"
  sed -e "s/^PORT=.*/PORT=$port/" -e "s/^ADMIN_PIN=.*/ADMIN_PIN=$pin/" .env.example > .env
  info 'Created .env.'
fi
PORT="$(sed -n 's/^PORT=//p' .env | tr -d '[:space:]')"
PORT="${PORT:-3000}"

# 4. Database and demo content ----------------------------------------------------------------
step 'Running database migrations'
npm run db:migrate
if [ "$SEED" = 1 ] && ask 'Load the demo content (questions, topics, decipher words)?' y; then
  npm run seed
fi

# 5. Production build ---------------------------------------------------------------------------
if [ "$DEV" = 1 ]; then
  step 'Skipping the production build (--dev)'
else
  step 'Building for production'
  npm run build
fi

# 6. Firewall -----------------------------------------------------------------------------------
step "Opening port $PORT to the local network"
if command -v ufw >/dev/null 2>&1 && systemctl is-active --quiet ufw 2>/dev/null; then
  if ask "ufw is active. Allow TCP port $PORT (sudo)?" y; then sudo ufw allow "$PORT/tcp"; else warn 'Skipped.'; fi
elif command -v firewall-cmd >/dev/null 2>&1 && systemctl is-active --quiet firewalld 2>/dev/null; then
  if ask "firewalld is active. Allow TCP port $PORT (sudo)?" y; then
    sudo firewall-cmd --permanent --add-port="$PORT/tcp" && sudo firewall-cmd --reload
  else
    warn 'Skipped.'
  fi
else
  info 'No active ufw or firewalld found; nothing to do.'
fi

# 7. cloudflared (tunnel for players on other networks) -------------------------------------------
step 'Checking cloudflared (lets players on other networks join)'
case "$(uname -m)" in
  x86_64) cf_arch=amd64 ;;
  aarch64|arm64) cf_arch=arm64 ;;
  armv7l|armv6l) cf_arch=arm ;;
  *) cf_arch='' ;;
esac
if command -v cloudflared >/dev/null 2>&1; then
  info 'cloudflared found.'
elif [ -z "$cf_arch" ] || ! command -v curl >/dev/null 2>&1; then
  warn "Can't download cloudflared here (needs curl and an x86_64 or ARM machine). Players will need the Wi-Fi."
elif ask 'Install cloudflared to /usr/local/bin so players on other networks can join (sudo)?' y; then
  cf_tmp="$(mktemp)"
  if curl -fsSL -o "$cf_tmp" "https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-$cf_arch" &&
    sudo install -m 755 "$cf_tmp" /usr/local/bin/cloudflared; then
    info "$(cloudflared --version)"
  else
    warn 'Could not install cloudflared. Players will need the Wi-Fi.'
  fi
  rm -f "$cf_tmp"
else
  warn 'Skipped. Players will need the Wi-Fi.'
fi

# 8. Git hooks ----------------------------------------------------------------------------------
step 'Activating git hooks'
if [ -d .git ] && command -v git >/dev/null 2>&1; then
  git config core.hooksPath .githooks
  info 'core.hooksPath = .githooks'
else
  info 'Not a git checkout; skipped.'
fi

# 9. Done ---------------------------------------------------------------------------------------
step 'Done'
ips="$(hostname -I 2>/dev/null || true)"
for ip in ${ips:-localhost}; do
  [[ "$ip" == *:* ]] && continue # skip IPv6
  info "Dashboard: http://$ip:$PORT/"
  info "Admin:     http://$ip:$PORT/admin"
  info "Players:   http://$ip:$PORT/play"
done
if [ "$DEV" = 1 ]; then
  info 'Start the dev servers with:  npm run dev   (players use port 5173 in dev)'
else
  info 'Start the game with:  ./scripts/setup/start-linux.sh   (add --open to open the dashboard)'
fi

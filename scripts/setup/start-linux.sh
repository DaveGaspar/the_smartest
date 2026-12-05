#!/usr/bin/env bash
# Start the production server. The server prints the LAN URLs, and the tunnel link once it is up.
#   ./start-linux.sh [--open] [--no-tunnel]
#   --open       also opens the dashboard in the default browser
#   --no-tunnel  skips the Cloudflare tunnel for players on other networks
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/../.."

if [ ! -f apps/server/dist/index.js ]; then
  echo 'Building first (npm run build)...'
  npm run build
fi

PORT="$(sed -n 's/^PORT=//p' .env 2>/dev/null | tr -d '[:space:]' || true)"
PORT="${PORT:-3000}"

OPEN=0
export TUNNEL=1
for arg in "$@"; do
  case "$arg" in
    --open) OPEN=1 ;;
    --no-tunnel) TUNNEL=0 ;;
  esac
done

export PATH="$HOME/.local/bin:$PATH"
if [ "$TUNNEL" = 1 ] && ! command -v cloudflared >/dev/null 2>&1; then
  echo 'Installing cloudflared so players on other networks can join (skip with --no-tunnel)...'
  ./scripts/setup/install-cloudflared.sh || echo '    Could not install cloudflared. Players will need the Wi-Fi.'
fi

if [ "$OPEN" = 1 ] && command -v xdg-open >/dev/null 2>&1; then
  (sleep 3 && xdg-open "http://localhost:$PORT/" >/dev/null 2>&1) &
fi

exec npm start

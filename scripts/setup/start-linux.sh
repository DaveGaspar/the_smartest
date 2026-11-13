#!/usr/bin/env bash
# Start the production server. The server prints the LAN URLs.
#   ./start-linux.sh [--open]   --open also opens the dashboard in the default browser
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/../.."

if [ ! -f apps/server/dist/index.js ]; then
  echo 'Building first (npm run build)...'
  npm run build
fi

PORT="$(sed -n 's/^PORT=//p' .env 2>/dev/null | tr -d '[:space:]')"
PORT="${PORT:-3000}"

if [ "${1:-}" = "--open" ] && command -v xdg-open >/dev/null 2>&1; then
  (sleep 3 && xdg-open "http://localhost:$PORT/" >/dev/null 2>&1) &
fi

exec npm start

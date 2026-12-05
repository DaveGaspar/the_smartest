#!/usr/bin/env bash
# Installs cloudflared (Cloudflare's tunnel client) to ~/.local/bin, no sudo needed.
# Used by setup-linux.sh and start-linux.sh.
set -euo pipefail

case "$(uname -m)" in
  x86_64) arch=amd64 ;;
  aarch64|arm64) arch=arm64 ;;
  armv7l|armv6l) arch=arm ;;
  *) echo "    No cloudflared download for $(uname -m)." >&2; exit 1 ;;
esac
command -v curl >/dev/null 2>&1 || { echo '    curl is needed to download cloudflared.' >&2; exit 1; }

tmp="$(mktemp)"
trap 'rm -f "$tmp"' EXIT
curl -fsSL -o "$tmp" "https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-$arch"
mkdir -p "$HOME/.local/bin"
install -m 755 "$tmp" "$HOME/.local/bin/cloudflared"
echo "    Installed $("$HOME/.local/bin/cloudflared" --version)"

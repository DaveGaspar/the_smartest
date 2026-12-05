import { spawn } from 'node:child_process';

/** The quick-tunnel address in cloudflared's log (hyphenated words, unlike api.trycloudflare.com). */
export function findTunnelUrl(log: string): string | null {
  return log.match(/https:\/\/[a-z0-9]+(?:-[a-z0-9]+)+\.trycloudflare\.com/)?.[0] ?? null;
}

/** Runs a Cloudflare quick tunnel to the port for as long as this process lives. */
export function startQuickTunnel(port: number, onUrl: (url: string) => void): void {
  const child = spawn('cloudflared', ['tunnel', '--no-autoupdate', '--url', `http://localhost:${port}`], {
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let log = '';
  let url: string | null = null;
  let stopped = false;
  const read = (chunk: Buffer) => {
    log = (log + chunk.toString()).slice(-4000);
    if (!url && (url = findTunnelUrl(log))) onUrl(url);
  };
  child.stdout.on('data', read);
  child.stderr.on('data', read);
  child.on('error', () => {
    stopped = true;
    console.warn(
      '  Tunnel: cloudflared is not installed, so players need the Wi-Fi.' +
        '\n  Install it (Windows: winget install --id Cloudflare.cloudflared) or start with --no-tunnel.\n',
    );
  });
  child.on('exit', (code) => {
    if (stopped) return;
    const last = log.trim().split('\n').pop() ?? '';
    console.warn(`  Tunnel: cloudflared stopped (exit code ${code}), so players need the Wi-Fi.\n  ${last}\n`);
  });
  const stop = () => {
    stopped = true;
    child.kill();
  };
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);
  process.on('exit', stop);
}

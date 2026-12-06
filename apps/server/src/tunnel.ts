import { spawn } from 'node:child_process';
import { Resolver } from 'node:dns/promises';
import { setTimeout as sleep } from 'node:timers/promises';

/** The quick-tunnel address in cloudflared's log (hyphenated words, unlike api.trycloudflare.com). */
export function findTunnelUrl(log: string): string | null {
  return log.match(/https:\/\/[a-z0-9]+(?:-[a-z0-9]+)+\.trycloudflare\.com/)?.[0] ?? null;
}

/**
 * A new quick-tunnel name appears in DNS ~15 s after cloudflared prints it. Asks public resolvers (not the
 * LAN's, which would cache the "no such name" answer) until it resolves; gives up after a minute.
 */
async function waitForDns(url: string): Promise<void> {
  const resolver = new Resolver({ timeout: 2000, tries: 1 });
  resolver.setServers(['1.1.1.1', '8.8.8.8']);
  const host = new URL(url).hostname;
  for (const end = Date.now() + 60_000; Date.now() < end; await sleep(1000)) {
    if (await resolver.resolve4(host).then(() => true, () => false)) return;
  }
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
    if (url || !(url = findTunnelUrl(log))) return;
    const found = url;
    void waitForDns(found).then(() => stopped || onUrl(found));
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
    stopped = true;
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

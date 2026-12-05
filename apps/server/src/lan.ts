import { networkInterfaces } from 'node:os';

/** Non-internal IPv4 addresses, most likely LAN addresses first. */
export function lanIPv4s(): string[] {
  const found: string[] = [];
  for (const addrs of Object.values(networkInterfaces())) {
    for (const a of addrs ?? []) {
      if (a.family === 'IPv4' && !a.internal && !a.address.startsWith('169.254.')) found.push(a.address);
    }
  }
  const rank = (ip: string) => (ip.startsWith('192.168.') ? 0 : ip.startsWith('10.') ? 1 : ip.startsWith('172.') ? 2 : 3);
  return [...new Set(found)].sort((a, b) => rank(a) - rank(b));
}

export function printUrls(port: number, devNote: boolean, publicUrl: string | null): void {
  const hosts = lanIPv4s();
  const lines = ['', '  Ամենախելացին / The Brainiest is running', ''];
  if (hosts.length === 0) {
    lines.push('  No LAN address found. Connect to Wi-Fi; until then use http://localhost:' + port);
  }
  for (const host of hosts.length ? hosts : ['localhost']) {
    const base = `http://${host}:${port}`;
    lines.push(`  Dashboard: ${base}/`, `  Admin:     ${base}/admin`, `  Players:   ${base}/play`, '');
  }
  if (publicUrl) lines.push(`  Players from anywhere (shown in the QR code): ${publicUrl}/play`, '');
  if (devNote) lines.push('  (dev mode: these URLs are the Vite dev server, which proxies to this API server)', '');
  console.log(lines.join('\n'));
}

import type { Socket } from 'socket.io-client';

/** serverTime ≈ Date.now() + offset */
let offset = 0;

export function serverNow(): number {
  return Date.now() + offset;
}

export function clockOffset(): number {
  return offset;
}

type PingSocket = Pick<Socket, 'connected'> & {
  timeout(ms: number): { emitWithAck(ev: 'time:ping', t: number): Promise<number> };
};

/** Estimate the clock offset from a few ping round trips, keeping the one with the lowest RTT. */
export async function syncClock(socket: unknown, samples = 5): Promise<void> {
  const s = socket as PingSocket;
  let best: { rtt: number; offset: number } | null = null;
  for (let i = 0; i < samples && s.connected; i++) {
    const t0 = Date.now();
    try {
      const serverTime = await s.timeout(3000).emitWithAck('time:ping', t0);
      const t1 = Date.now();
      const rtt = t1 - t0;
      const estimate = serverTime - (t0 + rtt / 2);
      if (!best || rtt < best.rtt) best = { rtt, offset: estimate };
    } catch {
      /* timed out: try the next sample */
    }
  }
  if (best) offset = best.offset;
}

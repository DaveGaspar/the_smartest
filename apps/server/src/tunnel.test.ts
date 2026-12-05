import { describe, expect, it } from 'vitest';
import { findTunnelUrl } from './tunnel';

describe('findTunnelUrl', () => {
  it('picks the quick-tunnel address out of the cloudflared log', () => {
    const banner = [
      'INF Requesting new quick Tunnel on trycloudflare.com...',
      'INF |  Your quick Tunnel has been created! Visit it at (it may take some time to be reachable):  |',
      'INF |  https://seasonal-deck-organisms-sf.trycloudflare.com                                      |',
    ].join('\n');
    expect(findTunnelUrl(banner)).toBe('https://seasonal-deck-organisms-sf.trycloudflare.com');
  });

  it('ignores the API address in errors', () => {
    expect(findTunnelUrl('ERR failed to request quick Tunnel: Post "https://api.trycloudflare.com/tunnel"')).toBeNull();
  });
});

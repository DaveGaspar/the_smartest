// The server-side shell around the pure engine: owns the current game, applies actions,
// and pushes role-filtered snapshots to every connected client.

import { randomUUID } from 'node:crypto';
import {
  type Cue,
  type EngineAction,
  type GameState,
  type I18nMessage,
  type PreparedGame,
  type ReduceResult,
  type RuntimeInfo,
  createGame,
  reduce,
  toAdminState,
  toPlayerState,
  toPublicState,
} from '@smartest/shared';
import type { AppServer } from '../socket/types';
import { hashToken, newPlayerToken } from '../auth';
import { lanIPv4s } from '../lan';

export class Orchestrator {
  state: GameState | null = null;
  /** token hash → player id */
  private tokens = new Map<string, string>();
  /** player id → number of open sockets */
  private online = new Map<string, number>();
  private dashboards = 0;

  constructor(private readonly io: AppServer) {}

  // --- lifecycle ---------------------------------------------------------------

  startGame(prep: Omit<PreparedGame, 'id'>): GameState {
    this.state = createGame({ ...prep, id: randomUUID() }, Date.now());
    this.tokens.clear();
    this.broadcast();
    return this.state;
  }

  // --- actions ----------------------------------------------------------------

  /** Apply an engine action. Throws GameError on rule violations. */
  dispatch(action: EngineAction): ReduceResult {
    if (!this.state) throw Object.assign(new Error('no game'), { key: 'errors.noGame' });
    const result = reduce(this.state, action, { now: Date.now(), random: Math.random });
    this.state = result.state;
    for (const cue of result.effects.cues) this.emitCue(cue);
    for (const notice of result.effects.notices) this.notifyAdmins(notice);
    this.broadcast();
    return result;
  }

  join(name: string, avatar: string): { playerId: string; token: string } {
    const playerId = randomUUID();
    this.dispatch({ type: 'join', playerId, name, avatar });
    const { token, hash } = newPlayerToken();
    this.tokens.set(hash, playerId);
    return { playerId, token };
  }

  /** Player id for a stored token, if that player is still in the game. */
  playerForToken(token: unknown): string | null {
    if (typeof token !== 'string' || !this.state) return null;
    const id = this.tokens.get(hashToken(token));
    if (!id) return null;
    const p = this.state.players.find((x) => x.id === id);
    return p && p.status !== 'kicked' ? id : null;
  }

  // --- presence ---------------------------------------------------------------

  playerConnected(id: string): void {
    this.online.set(id, (this.online.get(id) ?? 0) + 1);
    this.broadcast();
  }

  playerDisconnected(id: string): void {
    const n = (this.online.get(id) ?? 1) - 1;
    if (n <= 0) this.online.delete(id);
    else this.online.set(id, n);
    this.broadcast();
  }

  dashboardConnected(delta: 1 | -1): void {
    this.dashboards = Math.max(0, this.dashboards + delta);
    this.broadcast();
  }

  // --- broadcasting -------------------------------------------------------------

  runtime(): RuntimeInfo {
    const lanHosts = lanIPv4s();
    const advertised = this.state?.display.advertisedHost;
    return {
      online: new Set(this.online.keys()),
      dashboards: this.dashboards,
      lanHosts,
      joinHost: advertised && lanHosts.includes(advertised) ? advertised : (lanHosts[0] ?? 'localhost'),
      uploadsBase: '/uploads/',
    };
  }

  broadcast(): void {
    const s = this.state;
    if (!s) {
      this.io.to('admins').emit('state:admin', null);
      this.io.to('dashboards').emit('state:dashboard', null);
      this.io.to('players').emit('state:player', null);
      return;
    }
    const rt = this.runtime();
    this.io.to('admins').emit('state:admin', toAdminState(s, rt));
    this.io.to('dashboards').emit('state:dashboard', toPublicState(s, rt));
    this.io.to('guests').emit('state:player', toPlayerState(s, null, rt));
    for (const p of s.players) this.io.to(`p:${p.id}`).emit('state:player', toPlayerState(s, p.id, rt));
  }

  /** Send the current snapshot to one socket. */
  snapshotFor(role: 'admin' | 'dashboard' | 'player', playerId: string | null) {
    const s = this.state;
    if (!s) return null;
    const rt = this.runtime();
    if (role === 'admin') return toAdminState(s, rt);
    if (role === 'dashboard') return toPublicState(s, rt);
    return toPlayerState(s, playerId, rt);
  }

  emitCue(cue: Cue): void {
    this.io.to('dashboards').emit('cue', cue);
  }

  notifyAdmins(notice: I18nMessage): void {
    this.io.to('admins').emit('notice', notice);
  }
}

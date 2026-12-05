// The server-side shell around the pure engine: owns the current game, persists every
// transition, schedules timers, and pushes role-filtered snapshots to every client.

import {
  type Cue,
  type EngineAction,
  type GameState,
  type I18nMessage,
  type PreparedGame,
  type ReduceResult,
  type RuntimeInfo,
  type ScoreRound,
  GameError,
  computeScores,
  createGame,
  reduce,
  toAdminState,
  toPlayerState,
  toPublicState,
} from '@smartest/shared';
import { and, eq } from 'drizzle-orm';
import { hashToken, newPlayerToken } from '../auth';
import type { Repo } from '../db/repo';
import { gameEvents, gamePlayers, games } from '../db/schema';
import { env } from '../env';
import { lanIPv4s } from '../lan';
import type { AppServer } from '../socket/types';

export interface StandingRow {
  id: string;
  name: string;
  avatar: string;
  place: number;
  scores: { r1: number; r2: number; r3: number };
  eliminatedAfter: ScoreRound | null;
}

/** Game state without the frozen content (persisted on every transition). */
type StoredState = Omit<GameState, 'content'>;

export class Orchestrator {
  state: GameState | null = null;
  /** token hash → player id */
  private tokens = new Map<string, string>();
  /** player id → number of open sockets */
  private online = new Map<string, number>();
  private dashboards = 0;
  private timer: { id: number; handle: NodeJS.Timeout } | null = null;
  private persistedContentRev = 0;

  constructor(
    private readonly io: AppServer,
    private readonly repo: Repo,
    private readonly now: () => number = Date.now,
  ) {}

  // --- lifecycle ---------------------------------------------------------------------

  /** Load the active game after a restart. Running timers are paused. */
  restore(): boolean {
    const row = this.repo.db.select().from(games).where(eq(games.status, 'active')).get();
    if (!row) return false;
    const stored = row.state as StoredState;
    this.state = { ...stored, content: row.content as GameState['content'] };
    this.persistedContentRev = row.contentRev;
    this.tokens.clear();
    for (const p of this.repo.db.select().from(gamePlayers).where(eq(gamePlayers.gameId, row.id)).all()) {
      this.tokens.set(p.tokenHash, p.playerId);
    }
    this.dispatch({ type: 'restore' });
    return true;
  }

  /** True while a game is running (not in the lobby and not ended). */
  inProgress(): boolean {
    const p = this.state?.phase;
    return !!p && p !== 'LOBBY' && p !== 'WINNER' && p !== 'ABORTED';
  }

  startGame(prep: PreparedGame): GameState {
    this.clearTimer();
    // A game still open in the lobby (or ended) is replaced.
    if (this.state) this.closeRow(this.state, this.state.phase === 'WINNER' ? 'finished' : 'aborted');
    const state = createGame(prep, this.now());
    this.state = state;
    this.tokens.clear();
    const { content, ...stored } = state;
    this.repo.db
      .insert(games)
      .values({
        id: state.id,
        status: 'active',
        title: state.settings.appTitle_hy,
        createdAt: state.createdAt,
        version: state.version,
        state: stored,
        content,
        contentRev: state.contentRev,
      })
      .run();
    this.persistedContentRev = state.contentRev;
    this.log(state, 'gameCreated', { settings: state.settings });
    this.broadcast();
    return state;
  }

  /** Close the current game (if ended) so the dashboard returns to the title card. */
  closeGame(): void {
    if (!this.state) return;
    if (this.inProgress()) throw new GameError('errors.gameInProgress');
    this.clearTimer();
    this.closeRow(this.state, this.state.phase === 'WINNER' ? 'finished' : 'aborted');
    this.state = null;
    this.tokens.clear();
    this.io.to('players').emit('session:invalid');
    this.broadcast();
  }

  // --- actions --------------------------------------------------------------------------

  /** Apply an engine action. Throws GameError on rule violations. */
  dispatch(action: EngineAction): ReduceResult {
    const prev = this.state;
    if (!prev) throw new GameError('errors.noGame');
    const result = reduce(prev, action, { now: this.now(), random: Math.random });
    this.state = result.state;
    this.persist(result, action);
    this.applyBankEffects(result);
    this.scheduleTimer();
    for (const cue of result.effects.cues) this.emitCue(cue);
    for (const notice of result.effects.notices) this.notifyAdmins(notice);
    this.broadcast();
    return result;
  }

  join(name: string, avatar: string): { playerId: string; token: string } {
    const playerId = crypto.randomUUID();
    this.dispatch({ type: 'join', playerId, name, avatar });
    const { token, hash } = newPlayerToken();
    this.tokens.set(hash, playerId);
    this.repo.db
      .insert(gamePlayers)
      .values({ gameId: this.state!.id, playerId, tokenHash: hash, name, joinedAt: this.now() })
      .run();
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

  // --- persistence -------------------------------------------------------------------------

  private persist(result: ReduceResult, action: EngineAction): void {
    const s = result.state;
    const { content, ...stored } = s;
    const db = this.repo.db;
    db.transaction((tx) => {
      const contentChanged = s.contentRev !== this.persistedContentRev;
      tx.update(games)
        .set({ state: stored, version: s.version, ...(contentChanged ? { content, contentRev: s.contentRev } : {}) })
        .where(eq(games.id, s.id))
        .run();
      tx.insert(gameEvents)
        .values({ gameId: s.id, at: this.now(), version: s.version, type: eventType(action), payload: { action, log: result.effects.log } })
        .run();
      if (contentChanged) this.persistedContentRev = s.contentRev;
      if (action.type === 'admin' && action.action.type === 'rename') {
        tx.update(gamePlayers)
          .set({ name: action.action.name })
          .where(and(eq(gamePlayers.gameId, s.id), eq(gamePlayers.playerId, action.action.playerId)))
          .run();
      }
    });
    if (result.effects.finished) this.closeRow(s, s.phase === 'WINNER' ? 'finished' : 'aborted');
  }

  private closeRow(s: GameState, status: 'finished' | 'aborted'): void {
    const scores = computeScores(s);
    const order = s.standings ?? s.players.map((p) => p.id);
    const standings: StandingRow[] = order
      .map((id, i) => {
        const p = s.players.find((x) => x.id === id);
        return p
          ? { id, name: p.name, avatar: p.avatar, place: i + 1, scores: scores[id] ?? { r1: 0, r2: 0, r3: 0 }, eliminatedAfter: p.eliminatedAfter }
          : null;
      })
      .filter((x): x is StandingRow => x !== null);
    this.repo.db
      .update(games)
      .set({ status, endedAt: s.endedAt ?? this.now(), standings })
      .where(and(eq(games.id, s.id), eq(games.status, 'active')))
      .run();
  }

  private log(s: GameState, type: string, payload: unknown): void {
    this.repo.db.insert(gameEvents).values({ gameId: s.id, at: this.now(), version: s.version, type, payload }).run();
  }

  private applyBankEffects(result: ReduceResult): void {
    const fx = result.effects;
    if (fx.used.length) this.repo.markQuestionsUsed(fx.used, this.now());
    for (const r of fx.regrades) this.repo.setCorrectIndex(r.questionId, r.correctIndex, this.now());
    for (const w of fx.wordsUsed) this.repo.markWordUsed(w);
  }

  // --- timers -----------------------------------------------------------------------------------

  private clearTimer(): void {
    if (this.timer) clearTimeout(this.timer.handle);
    this.timer = null;
  }

  /** Keep one setTimeout in sync with the state's timer; the server enforces deadlines. */
  private scheduleTimer(): void {
    const t = this.state?.timer;
    if (!t || !t.running || t.deadline === null) return this.clearTimer();
    if (this.timer?.id === t.id) {
      clearTimeout(this.timer.handle);
    } else {
      this.clearTimer();
    }
    const delay = Math.max(0, t.deadline - this.now());
    const handle = setTimeout(() => {
      this.timer = null;
      try {
        this.dispatch({ type: 'timerExpired', timerId: t.id });
      } catch (err) {
        console.error('timer expiry failed', err);
      }
    }, delay);
    this.timer = { id: t.id, handle };
  }

  // --- presence ------------------------------------------------------------------------------------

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

  // --- broadcasting --------------------------------------------------------------------------------

  runtime(): RuntimeInfo {
    const lanHosts = lanIPv4s();
    const advertised = this.state?.display.advertisedHost;
    return {
      online: new Set(this.online.keys()),
      dashboards: this.dashboards,
      lanHosts,
      publicUrl: env.publicUrl,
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

  /** The current snapshot for one socket. */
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

  /** Stop timers (tests and shutdown). */
  dispose(): void {
    this.clearTimer();
  }
}

function eventType(action: EngineAction): string {
  if (action.type === 'admin') return `admin.${action.action.type}`;
  if (action.type === 'player') return `player.${action.intent.type}`;
  return action.type;
}

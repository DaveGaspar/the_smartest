// Socket.IO event contracts. Payloads are validated with zod on the server (schemas.ts).

import type { AdminAction, JoinPayload, PlayerIntent } from './schemas';
import type { Cue, I18nMessage, Role } from './types';
import type { AdminState, DashboardState, PlayerState } from './views';

export type Ack<T = undefined> = { ok: true; data?: T } | { ok: false; error: I18nMessage };
export type AckFn<T = undefined> = (result: Ack<T>) => void;

export interface HandshakeAuth {
  role: Role;
  /** Admin token (admin) or player token (player, optional before joining). */
  token?: string;
}

export interface JoinResult {
  playerId: string;
  token: string;
}

export interface IntentResult {
  /** Decipher guesses: whether the guess was right. */
  correct?: boolean;
}

export interface ServerToClientEvents {
  'state:admin': (state: AdminState | null) => void;
  'state:dashboard': (state: DashboardState | null) => void;
  'state:player': (state: PlayerState | null) => void;
  cue: (cue: Cue) => void;
  notice: (notice: I18nMessage) => void;
  /** The stored player token is no longer valid (kicked, or the game ended). */
  'session:invalid': () => void;
}

export interface ClientToServerEvents {
  'time:ping': (clientTime: number, ack: (serverTime: number) => void) => void;
  'player:join': (payload: JoinPayload, ack: AckFn<JoinResult>) => void;
  'player:intent': (intent: PlayerIntent, ack: AckFn<IntentResult>) => void;
  'admin:action': (action: AdminAction, ack: AckFn) => void;
  'dashboard:audioEnded': (seq: number) => void;
}

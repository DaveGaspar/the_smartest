import type { Server as HttpServer } from 'node:http';
import {
  type Ack,
  GameError,
  type HandshakeAuth,
  type I18nMessage,
  adminActionSchema,
  joinSchema,
  playerIntentSchema,
  toFieldErrors,
} from '@smartest/shared';
import { Server } from 'socket.io';
import { ZodError } from 'zod';
import { verifyAdminToken } from '../auth';
import type { Orchestrator } from '../game/orchestrator';
import type { AppServer, AppSocket } from './types';

export function toErrorMessage(err: unknown): I18nMessage {
  if (err instanceof GameError) return err.toMessage();
  if (err instanceof ZodError) {
    const first = toFieldErrors(err)[0];
    return first ? { key: first.key, ...(first.params ? { params: first.params } : {}) } : { key: 'errors.invalid' };
  }
  if (err && typeof err === 'object' && 'key' in err && typeof err.key === 'string') return { key: err.key };
  console.error(err);
  return { key: 'errors.server' };
}

/** Run `fn` and report the outcome through a Socket.IO acknowledgement. */
function respond<T>(ack: unknown, fn: () => T | undefined): void {
  const reply = typeof ack === 'function' ? (ack as (r: Ack<T>) => void) : () => {};
  try {
    const data = fn();
    reply(data === undefined ? { ok: true } : { ok: true, data });
  } catch (err) {
    reply({ ok: false, error: toErrorMessage(err) });
  }
}

export function createSocketServer(http: HttpServer): AppServer {
  return new Server(http, {
    cors: { origin: true },
    pingInterval: 10_000,
    pingTimeout: 8_000,
  });
}

export function attachSocketHandlers(io: AppServer, game: Orchestrator): void {
  io.use((socket, next) => {
    const auth = (socket.handshake.auth ?? {}) as Partial<HandshakeAuth>;
    if (auth.role === 'admin') {
      if (!verifyAdminToken(auth.token)) return next(new Error('unauthorized'));
      socket.data = { role: 'admin', playerId: null };
    } else if (auth.role === 'dashboard') {
      socket.data = { role: 'dashboard', playerId: null };
    } else if (auth.role === 'player') {
      socket.data = { role: 'player', playerId: game.playerForToken(auth.token) };
    } else {
      return next(new Error('unknown role'));
    }
    next();
  });

  io.on('connection', (socket: AppSocket) => {
    socket.on('time:ping', (_clientTime, ack) => {
      if (typeof ack === 'function') ack(Date.now());
    });

    const { role } = socket.data;
    if (role === 'admin') onAdmin(socket, game);
    else if (role === 'dashboard') onDashboard(socket, game);
    else onPlayer(socket, game);
  });
}

function onAdmin(socket: AppSocket, game: Orchestrator): void {
  void socket.join('admins');
  socket.emit('state:admin', game.snapshotFor('admin', null) as never);

  socket.on('admin:action', (raw, ack) =>
    respond(ack, () => {
      const action = adminActionSchema.parse(raw);
      game.dispatch({ type: 'admin', action });
      if (action.type === 'kick') {
        const room = `p:${action.playerId}`;
        socket.nsp.to(room).emit('session:invalid');
        socket.nsp.in(room).socketsJoin('guests');
        socket.nsp.in(room).socketsLeave(room);
      }
      return undefined;
    }),
  );
}

function onDashboard(socket: AppSocket, game: Orchestrator): void {
  void socket.join('dashboards');
  socket.emit('state:dashboard', game.snapshotFor('dashboard', null) as never);
  game.dashboardConnected(1);
  socket.on('disconnect', () => game.dashboardConnected(-1));
  socket.on('dashboard:audioEnded', (seq) => {
    if (typeof seq !== 'number') return;
    try {
      game.dispatch({ type: 'audioEnded', seq });
    } catch {
      /* stale or irrelevant */
    }
  });
}

function bindPlayer(socket: AppSocket, game: Orchestrator, playerId: string): void {
  socket.data.playerId = playerId;
  void socket.leave('guests');
  void socket.join(['players', `p:${playerId}`]);
  game.playerConnected(playerId);
}

function onPlayer(socket: AppSocket, game: Orchestrator): void {
  const { playerId } = socket.data;
  if (playerId) {
    bindPlayer(socket, game, playerId);
  } else {
    void socket.join(['players', 'guests']);
    if (socket.handshake.auth?.token) socket.emit('session:invalid');
  }
  socket.emit('state:player', game.snapshotFor('player', socket.data.playerId) as never);

  socket.on('disconnect', () => {
    if (socket.data.playerId) game.playerDisconnected(socket.data.playerId);
  });

  socket.on('player:join', (raw, ack) =>
    respond(ack, () => {
      if (socket.data.playerId) throw new GameError('errors.alreadyJoined');
      const payload = joinSchema.parse(raw);
      const result = game.join(payload.name, payload.avatar);
      bindPlayer(socket, game, result.playerId);
      return result;
    }),
  );

  socket.on('player:intent', (raw, ack) =>
    respond(ack, () => {
      const pid = socket.data.playerId;
      if (!pid) throw new GameError('errors.notJoined');
      const intent = playerIntentSchema.parse(raw);
      const { effects } = game.dispatch({ type: 'player', playerId: pid, intent });
      return (effects.reply ?? undefined) as never;
    }),
  );
}

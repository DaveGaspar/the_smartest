import type { ClientToServerEvents, HandshakeAuth, ServerToClientEvents } from '@smartest/shared';
import { type Socket, io } from 'socket.io-client';
import { syncClock } from './clock';

export type AppSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

/** Connect to the game server (same origin; Vite proxies /socket.io in dev). */
export function connectSocket(auth: () => HandshakeAuth): AppSocket {
  const socket: AppSocket = io({
    // A function so a reconnect always sends the latest token.
    auth: (cb) => cb(auth() as unknown as object),
    transports: ['websocket', 'polling'],
    reconnectionDelay: 500,
    reconnectionDelayMax: 3000,
  });
  socket.on('connect', () => void syncClock(socket));
  return socket;
}

import type { ClientToServerEvents, Role, ServerToClientEvents } from '@smartest/shared';
import type { Server, Socket } from 'socket.io';

export interface SocketData {
  role: Role;
  playerId: string | null;
}

export type AppServer = Server<ClientToServerEvents, ServerToClientEvents, Record<string, never>, SocketData>;
export type AppSocket = Socket<ClientToServerEvents, ServerToClientEvents, Record<string, never>, SocketData>;

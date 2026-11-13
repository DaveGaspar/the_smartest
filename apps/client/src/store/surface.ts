import type { Ack, AdminAction, AdminState, IntentResult, PlayerIntent, PlayerState, PublicState } from '@smartest/shared';
import { create } from 'zustand';
import type { AppSocket } from '@/lib/socket';

interface SurfaceStore<T> {
  state: T | null;
  /** True once the first snapshot has arrived. */
  ready: boolean;
  setState: (s: T | null) => void;
}

function surfaceStore<T>() {
  return create<SurfaceStore<T>>((set) => ({
    state: null,
    ready: false,
    setState: (state) => set({ state, ready: true }),
  }));
}

export const useDashboardStore = surfaceStore<PublicState>();
export const usePlayerStore = surfaceStore<PlayerState>();
export const useAdminStore = surfaceStore<AdminState>();

let socket: AppSocket | null = null;
export const setActiveSocket = (s: AppSocket | null) => {
  socket = s;
};
export const getActiveSocket = () => socket;

const offline = { ok: false as const, error: { key: 'errors.network' } };

export async function sendAdmin(action: AdminAction): Promise<Ack> {
  if (!socket?.connected) return offline;
  try {
    return await socket.timeout(8000).emitWithAck('admin:action', action);
  } catch {
    return offline;
  }
}

export async function sendIntent(intent: PlayerIntent): Promise<Ack<IntentResult>> {
  if (!socket?.connected) return offline;
  try {
    return await socket.timeout(8000).emitWithAck('player:intent', intent);
  } catch {
    return offline;
  }
}

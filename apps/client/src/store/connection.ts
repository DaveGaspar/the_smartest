import { create } from 'zustand';

export type ConnectionStatus = 'connecting' | 'connected' | 'disconnected';

interface ConnectionStore {
  status: ConnectionStatus;
  setStatus: (s: ConnectionStatus) => void;
}

export const useConnection = create<ConnectionStore>((set) => ({
  status: 'connecting',
  setStatus: (status) => set({ status }),
}));

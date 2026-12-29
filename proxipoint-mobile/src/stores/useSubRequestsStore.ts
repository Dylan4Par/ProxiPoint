import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { keepSeen } from '../lib/subRequests';
import { fetchMySubRequests } from '../services/sublinkApi';
import type { SportOpening } from '../types/sublink';
import { useAuthStore } from './useAuthStore';

const SEEN_KEY = 'sl.subRequests.seen.v1';

interface State {
  requests: SportOpening[];
  /** Ids already shown on the Teams page (saved, so the badge stays gone after a restart). */
  seen: string[];
  load: () => Promise<void>;
  /** The Teams page is open: everything listed now counts as seen. */
  markSeen: () => void;
  /** Passed on (or otherwise done with): off the list now, before the server says so. */
  drop: (id: string) => void;
}

/**
 * Sub requests for me (notifications about sub spots, first dibs, spots held for me), for the
 * Teams page's list and the Teams tab's badge. Reloaded when one arrives, when the app comes back
 * to the front, and after taking a spot.
 */
export const useSubRequestsStore = create<State>((set, get) => ({
  requests: [],
  seen: [],
  load: async () => {
    const token = await useAuthStore.getState().accessToken().catch(() => null);
    if (!token) return;
    try {
      const [requests, saved] = await Promise.all([fetchMySubRequests(token), AsyncStorage.getItem(SEEN_KEY).catch(() => null)]);
      const seen = keepSeen(saved ? (JSON.parse(saved) as string[]) : get().seen, requests.map((r) => r.id));
      set({ requests, seen });
      void AsyncStorage.setItem(SEEN_KEY, JSON.stringify(seen)).catch(() => undefined);
    } catch {
      // Offline or the server is busy: keep what's shown.
    }
  },
  drop: (id) => set((st) => ({ requests: st.requests.filter((r) => r.id !== id) })),
  markSeen: () => {
    const seen = get().requests.map((r) => r.id);
    set({ seen });
    void AsyncStorage.setItem(SEEN_KEY, JSON.stringify(seen)).catch(() => undefined);
  },
}));

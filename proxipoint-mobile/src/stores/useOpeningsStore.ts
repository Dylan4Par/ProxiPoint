import { create } from 'zustand';
import { claimOpening, ClaimError, fetchOpenings } from '../services/sublinkApi';
import { DEFAULT_OPENING_FILTERS, withClaim } from '../lib/sublinkOpenings';
import { useAuthStore } from './useAuthStore';
import type { ClaimErrorCode, OpeningFilterState, SportOpening } from '../types/sublink';

/**
 * SubLink openings and Discover's filters. Separate from useDiscoveryStore (ProxiPoint's Points),
 * which is left as it is.
 */
interface OpeningsState {
  openings: SportOpening[];
  loading: boolean;
  loadError: string | null;
  filters: OpeningFilterState;
  /** Openings with a claim on the way (button shows a spinner). */
  claiming: Record<string, true>;
  load: (near: { latitude: number; longitude: number }) => Promise<void>;
  setFilters: (patch: Partial<OpeningFilterState>) => void;
  resetFilters: () => void;
  /** Take a spot. Shows as taken at once; undone if the server says no. Resolves to null or why not. */
  claim: (id: string) => Promise<ClaimErrorCode | null>;
}

async function tokenOrNull(): Promise<string | null> {
  try {
    return await useAuthStore.getState().accessToken();
  } catch {
    return null;
  }
}

export const useOpeningsStore = create<OpeningsState>((set, get) => ({
  openings: [],
  loading: false,
  loadError: null,
  filters: DEFAULT_OPENING_FILTERS,
  claiming: {},

  load: async (near) => {
    set({ loading: true, loadError: null });
    try {
      const openings = await fetchOpenings(near, await tokenOrNull());
      set({ openings, loading: false });
    } catch (error) {
      set({ loading: false, loadError: error instanceof Error ? error.message : 'Could not load openings' });
    }
  },

  setFilters: (patch) => set({ filters: { ...get().filters, ...patch } }),
  resetFilters: () => set({ filters: DEFAULT_OPENING_FILTERS }),

  claim: async (id) => {
    const before = get().openings.find((o) => o.id === id);
    if (!before || get().claiming[id]) return null;
    // Optimistic: the card shows the spot taken right away.
    set((s) => ({
      claiming: { ...s.claiming, [id]: true },
      openings: s.openings.map((o) => (o.id === id ? withClaim(o) : o)),
    }));
    const done = (openings: (list: SportOpening[]) => SportOpening[]) =>
      set((s) => {
        const { [id]: _, ...claiming } = s.claiming;
        return { claiming, openings: openings(s.openings) };
      });
    try {
      const updated = await claimOpening(id, await tokenOrNull());
      done((list) => list.map((o) => (o.id === id ? updated : o)));
      return null;
    } catch (error) {
      // Put it back as it was.
      done((list) => list.map((o) => (o.id === id ? before : o)));
      return error instanceof ClaimError ? error.code : 'unknown';
    }
  },
}));
